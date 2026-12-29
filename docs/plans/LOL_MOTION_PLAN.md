# LOL_MOTION_PLAN: films made from code, shot by shot, with Blender, the Craft apps and ComfyQ

**Status: step 1 approved by the owner, 2026-12-29 (20:22), after the apps' measurement; steps 2 to 5 wait. Nothing is built.**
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
  one, only later (step 1 starts simpler, with the page itself). We borrow [cinetic](https://github.com/Leonxlnx/cinetic)'s rules of motion design (MIT), and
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
- **Privacy:** the strips of frames go to the farm's model, as the page check's pictures already do. No new line for step
  1; each new maker follows its own.

## Questions

1. **Start step 1?** Recommended: yes, it is the cheapest way to know whether the window is worth building.
2. **A real brief** for the third film. Default: a 30 s presentation of LlmOnLan for the school's teachers.
