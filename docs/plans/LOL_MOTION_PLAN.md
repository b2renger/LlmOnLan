# LOL_MOTION_PLAN: films made from code, shot by shot, with Blender, the Craft apps and ComfyQ

**Status: step 1 approved by the owner, 2026-12-29 (20:22), and built the same night (`cda22fac`, `76594944`), not released. The owner's verdict on its three films (2026-12-30 00:22): *"pretty basic, can we go
further and have subjects and styles , we need to have professional motion design films"*. Step 1b (subjects and styles) answers it: built on `main` the same night, not released, and waiting for the owner's eye; steps 2 to 5 wait.**
The order (*"1, yes"*, 19:46): **the skill and three test films first, the window after.** The ask (18:29): *"I am thinking about building
a lol motion tab to build videos from code aswell"*, and (19:29) *"a lol motion window that could orchestrate code and mcps
with blender and artcraft apps"*. Part of [the overview](NEXT_CHAPTER_OVERVIEW.md); the projects read are in
[VIDEO_FROM_CODE](../research/VIDEO_FROM_CODE_2026-12-29.md).

## The idea: a shot list, not a video editor

A film is a **list of shots**. Each shot has a few seconds, a sentence that describes it, **a maker**, a preview, and a
*Redo* button. The agent writes the list with you, then gives each shot to its maker, then joins them.

| Maker | Good for | Where it runs |
|---|---|---|
| **Code** (a page, p5, three.js) | titles, diagrams, data, type, shaders | this computer |
| **Blender** | 3D scenes, cameras, light | the person's Blender, or one of the school's |
| **EffectCraft, AniCraft** | effects, drawn animation | the person's computer |
| **ComfyQ** | generated images and clips | the network's ComfyQ machines |
| **A file** | filmed video, a photo, a sound | the project |

If a shot is wrong, you redo that shot only. If you prefer your own editing software, each shot is a file in the
project's folder.

## Two things I learned today that shape this

- **The model checks still pictures, not movement.** FilmCraft's zoom moved by about 3 %; the model reported 15 %, sure of
  itself. So the agent must be shown **a strip of frames** for each shot, and the movement must be **measured by code**.
- **This app can already make the video file.** Its browser (Electron 45.7) encodes 1080p H.264 at about 240 images a second
  on this computer, sound included. Only the last step is missing, putting them in an .mp4: a small library does it
  (Mediabunny, MPL-2.0). *Not checked on a Mac, on Linux, or on a slow laptop.*

## Options for the engine

- **A. HyperFrames** (Apache-2.0): scenes in HTML, ten skills for agents. It needs FFmpeg and Node on each computer, and I
  haven't read what it sends home.
- **B. Our own small one, on what we ship (recommended).** One rule for every code shot: a function `seek(t)` that draws
  the picture at time *t*. A hidden window asks for each frame in turn, so a slow computer makes the same film as a fast
  one, only later (step 1 starts simpler, with the page itself; as built, the rule is `draw(g, t, s)`). We borrow [cinetic](https://github.com/Leonxlnx/cinetic)'s rules of motion design (MIT), and
  nanolize's skill for Blender films (Apache-2.0) and its habit of comparing each shot with its brief.
- **C. Remotion.** Its licence is its own; it is free for non-profits, and schools are not named. No.

**What nanolize proves, and what it costs:** NVIDIA's *Apollo 11*, 232 seconds from a written brief, took 14,271 agent
sessions, about $14,660 of model calls and 500 hours of graphics card. Ours will be short films with a person choosing.

## Steps

1. **The *motion* skill and three test films**, in LOL Vibe, no new window. Size **M**: a skill alone is not enough. LOL
   Vibe's agent has no command line, so it can't call a video program: **the page makes the film**.
   - **A small library the Preview gives to the project's page**, as it gives `/lol-agent.mjs` today. It asks the page for each
     frame, draws the strip of frames, measures how much changes from one to the next, and writes the MP4. One new
     dependency, Mediabunny (MPL-2.0). *Checked on 2026-12-29:* a Preview page may encode video. In a real project's page, 300
     images of 1920 × 1080 in H.264 at 59 a second, on this computer while it was busy; AAC sound is offered too.
   - Its limit: shots drawn on a canvas (2D, p5, three.js, shaders). A shot made of ordinary page text needs the hidden
     window: step 3.
   - The skill: `seek(t)`, a rhythm, *look at the strip before you say it moves*.
   - The films: (1) a 10 s title in pure code; (2) a 20 s film of a data table; (3) a 30 s project presentation with a code
     title, a ComfyQ picture, and **two files made beforehand**: a Blender clip (through Open WebUI's Blender tool) and a
     French voice. In step 1 Blender is not a maker yet.
   - *From you:* one brief you would really use for the third film, and your eye on the three.
   - *Done when:* you'd show one of them to a class. If none, we stop here and you have lost a skill, not a window.
   - **As built** ([client](../context/client.md), *Films*): the page is one `index.html` that imports `/lol-motion.mjs`. Each shot is a function
     `draw(g, t, s)` that draws the moment `t` from `t` alone. The library plays, shows the contact sheet, checks the film by code
     and writes the .mp4.
   - **The three films**, each written by LOL Vibe's agent (Qwen4) from one French message, then remade once: *Portes ouvertes*, 10 s;
     *Températures à Paris 2026*, 20 s; *LlmOnLan pour les enseignants*, 30 s, with a voice, a ComfyQ picture and a Blender clip. One to
     two minutes of writing each time; two to three seconds to make the .mp4 on this computer.
   - **What they taught:** the first versions were correct and banal, all alike; the skill now asks for a look of the film's own. One
     round of *Contact sheet ▸ Annotate ▸ Send to the agent* corrected what was asked in both films it was tried on (1 and 3).
   - *Not checked:* a Mac, Linux, a slow laptop, the packed client, a class at once.
1b. **Subjects and styles** (the owner, 2026-12-30 00:22). Size **M**. The first films were a title over rectangles, because the library
   gave the model an empty canvas and the model draws without seeing. So the craft moves into the library:
   - **A style decides how a shape is made**, not only its colours: a flat poster, cut paper with its shadows and its 12 pictures a second, a two-ink print,
     a hand's line that draws itself, light in the dark. Each has its letters, its texture, its movement and its passage from shot to shot.
   - **A subject is only its outlines** (people with joints, objects, places, any SVG of the project), so every subject goes with every style.
   - **The engine:** a camera with depth, passages drawn from both shots, movement blur when the .mp4 is made.
   - The skill is rewritten around choosing and staging. The check still finds an empty shot, a still one, and cut or overlapping words.
   - *Done when:* the same story in several styles looks like several films, and LOL Vibe's agent makes one you'd show, from one sentence.
   - **As built** ([client](../context/client.md), *Styles and subjects*): seven styles of two palettes, 50 things, people with nine poses, a crowd, nine places,
     any SVG of the project. The skill went from *how to draw* to *how to choose and stage*; it is 10 KB, as before.
   - **The same story in the seven styles:** seven films of 21 s, without a line of work for each pair of subject and style.
   - **Films by the farm's model alone** (Qwen4 on a Spark), one French sentence each, never seeing a picture: a welcome in clay, an exhibition in comic strip, a
     bakery in cut paper, a drop of water in cut paper, 1 min 26 to 5 min 50 of writing. The check's own words, sent back once, took them from 14 faults to 1, from 2 to 0 and
     from 3 to 0; the fourth had none.
   - **In the real client,** by real clicks: *"Fais un film de 20 secondes, en papier découpé, qui raconte la première journée d'une étudiante dans notre école de design."*
     62.7 s of writing; one message (*"une personne marche à reculons…"*, *"assieds-la vraiment à la table"*), 49.0 s; one press of **Try to fix the errors**, 11.8 s. No fault left.
   - **What these films taught the check:** a head cut by the top of the picture, a subject never in the picture, words hard to read on half of a line, a person who
     walks backwards. The model does not see its film: these sentences are its eyes.
   - **What it costs:** the .mp4 of 12 to 21 s of film takes 4 to 150 s to make on this computer (cut paper 4 s, comic strip 9 s, poster 22 s, clay 56 to 70 s, neon 150 s).
   - *Not checked:* a Mac, Linux, a laptop (the slow styles will be slower there), the packed client, a class at once. *Known limits:* no music, the computer's own
     fonts only, and the agent sees its film only when a person sends it the contact sheet.
2. **The shot list as a file** in the project (`film.json`: size, shots, seconds, maker, brief, file), written and read by the
   agent, with *Redo* on one shot. *Done when:* changing one sentence remakes one shot.
3. **The window**, LOL Motion: the list on the left, the shot in the middle, a strip of frames under it, the agent on the
   right. A mockup first, for your yes. *Done when:* you make a film without touching a file.
4. **More makers** as their tools arrive: the Craft apps through [the apps' door](APPS_DOOR_PLAN.md), Blender through its
   tool, physika's cloth and liquids. *Done when:* a film holds shots from three makers.
5. **Sound:** a voice, music, cuts on the beat (beats found on this computer, see [the vision and sound
   plan](COMPUTER_SENSES_PLAN.md)).

## Limits to know

- **A class of 30** making films at once has not been measured. The pictures are made on each person's computer; the
  model and ComfyQ are shared, and ComfyQ makes one job at a time per machine.
- **Blender:** students run it themselves or borrow a school machine (your answer, 19:46).
- **Privacy:** nothing of the film goes to the farm's model by itself. The page check sends words, and only when the person presses *Try to fix the
  errors*; the contact sheet goes when they press *Annotate* and *Send to the agent*, which privacy.md already covers. (The first version of this plan
  said the check already sent pictures: it does not.) Each new maker follows its own rules.

## Questions

1. ~~Start step 1?~~ Yes (2026-12-29 20:22), done.
2. ~~A real brief for the third film.~~ The default was taken: a 30 s presentation of LlmOnLan for the school's teachers.
3. ~~Would you show one of the three to a class?~~ Not these: *"pretty basic"* (2026-12-30). Step 1b.
4. **Would you show one of the films of step 1b?** If not, what is missing: the drawing, the movement, the sound, the writing?
5. **May the agent look at its own contact sheet, once, by itself?** Today it gets the check's words and no picture, unless a person sends one. It is probably the largest gain left, and it
   is a new automatic sending (pictures of the page, to the farm's model): a sentence for privacy.md. *Default: no.*
6. **Open fonts and music inside the app?** Each is a file to ship with its licence. *Default: no, the computer's fonts and the project's own sounds.*
