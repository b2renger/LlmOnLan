# LOL_MOTION_PLAN: films made from code, shot by shot, with Blender, the Craft apps and ComfyQ

**Status: steps 1, 1b and 7b are released in client v0.2.33 (2026-12-30); the owner asked for the tab at once (19:21: *"the lol motion tab now aswell"*), so steps 2 (the list, with *Redo*), 3 (the tabs' names and their order) and 5 (the window) are built the same evening for v0.2.34. Next: 4 (*Open in EffectCraft / AniCraft*), 1c (people who sit), the agent's own look at its film, then the ComfyQ and Blender makers. Before that: the list of shots and the order of the tabs decided by the owner, 2026-12-30 (15:27); steps 1c to 5 are the way to it, every question below is answered but 6 (fonts and music). Step 1 approved by the owner, 2026-12-29 (20:22), and built the same night (`cda22fac`, `76594944`), released in v0.2.33. The owner's verdict on its three films (2026-12-30 00:22): *"pretty basic, can we go
further and have subjects and styles , we need to have professional motion design films"*. Step 1b (subjects and styles) answers it: built on `main` the same night, released in v0.2.33, and shown to nobody yet (the owner, 13:40).**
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

## Where it stands among the tabs

**LOL Chat · LOL Motion · LOL Vibe · LOL Computer** (the owner, 2026-12-30 15:27), then **Docs**. The bar reads so since v0.2.34; before, *Open WebUI · LOL Vibe · Computer*.

- *LOL Chat* is our tab's name, in our own bar. The page inside stays Open WebUI, with its name and its logo, and the tab's tooltip says it: *Chat, with Open WebUI*.
- **The names and the order can come before the window:** *LOL Chat · LOL Vibe · LOL Computer* first, then LOL Motion takes the second place. In one piece, after v0.2.33.
- **It is a small change** (read in the code, 2026-12-30): three labels in `shell/renderer/index.html`. The app and its tests choose a tab by its id, never by its text or its place, so nothing a person saved is touched
  and the tab they left open opens again. The work is in the words: about 70 lines of help, lessons, skills and HUMAN_TESTS send a person to one of these tabs.
- **One trap: *LOL Chat* was LOL Vibe's own name until 2026-09-27.** Two messages about old histories still say it (`clientData.ts`, *"export them from the version that wrote them (LOL Chat › Settings)"*). They
  must say *LOL Vibe, named LOL Chat before October 2026*, or a person will look in the wrong tab.
- *Use the Computer*, the *LlmOnLan Computer* tool and the names the model sees stay: Open WebUI and saved projects know them.

## Changing a shot by hand

The owner's condition for a list in place of a timeline (2026-12-30 15:27): *"we would need to be able to edit each element of the list with effect craft and anicraft"*. So each shot of the list has **Open in ▾**:

| Open in | What the person can do | What comes back into the film | Which shots |
|---|---|---|---|
| **EffectCraft** | effects, light, colour, titles, masks, speed | the shot, remade | all: the shot is a video on a layer |
| **AniCraft** | draw and animate over the shot, picture by picture | the drawing alone, on a transparent ground, laid over the shot | all: the shot shows under the drawing, as a guide |
| **Blender** | the scene, the camera, the light | the shot, rendered again | those Blender made |
| **LOL Vibe** | the shot's code | the shot, drawn again | those code made |

- **Saving is enough.** The person presses *Save* in EffectCraft or AniCraft. LlmOnLan sees the file change, makes the pictures with the app's own command line, and the shot in the list is
  new. Nobody exports anything.
- **The work done by hand survives a *Redo*.** The maker writes `shot.mp4`; EffectCraft's file keeps the effects and points at it; AniCraft's file keeps the drawing. A shot remade by its maker goes under the
  same effects and the same drawing. If its length changed, the list says so.
- **The agent can do the same by words** (*"make the title glow"*), on the same file, through [the apps' door](APPS_DOOR_PLAN.md). One at a time: while the file is open in the app's window, the agent says so and waits.
- **AniCraft cannot open a video by itself** without a program called FFmpeg, which most computers don't have. We give it the shot's pictures instead: our own page already reads them.
- Both apps are free and run on Windows, Mac and Linux. On a computer without them, *Open in* shows them greyed, with where to get them.

**Tried on 2026-12-30:** a picture of *Premier jour* put under an AniCraft drawing as a locked guide, a disc animated over it, exported alone on a transparent ground and laid over the shot in a browser: 25
pictures of 1920 × 1080 in 0.13 s. **And with EffectCraft:** a 4 s shot of a film of ours, a title and a blur in `effect.ecproj`, drawn from the command line in 0.8 s (120 pictures, on the processor). Then
`shot.mp4` was replaced by another shot and drawn again: **the title is on the new shot, and the project's file had not changed by one byte.** So a *Redo* keeps the work done by hand, as written above.

![The same EffectCraft title over a first shot, then over the shot that replaced it](../reports/assets/2026-12-30/effectcraft-by-hand.webp)

*Not tried:* opening the app's window on a given project from outside; a Mac, where EffectCraft's command line is a separate download; the two apps on the same shot. *Learnt:* EffectCraft shows black for a video in the
old `mp4v` format, so our `shot.mp4` is always H.264.

A shot is a folder of the project, so all of this is files a person can keep:

```
film.json                      the list: size, pictures a second, and for each shot its name, seconds, maker, sentence
shots/02-la-rencontre/
  shot.mp4                     what the maker made
  effect.ecproj  effect.mp4    the work in EffectCraft, and its result
  drawing.anicraft  over.webp  the drawing in AniCraft, and its result
  scene.blend  scene.py        a Blender shot's own files
```

## ComfyQ and Blender as makers

### ComfyQ: pictures and clips made by the school's machines

What its cards give, timed by ComfyQ itself on an RTX 5090 (2026-12-11). The first job after another card adds 7 s for a picture, about 50 s for a clip. A clip lasts 5 s, 10 at most:

| Card | Gives | One job |
|---|---|---|
| FLUX.3 Klein, *Make a picture in seconds* | a picture | 6 s |
| LTX 2.5, *Bring a picture to life* | a clip that starts on that picture | 50 s |
| LTX 2.5, *Make a video between two pictures* | a clip that starts on one and ends on the other | 67 s |
| LTX 2.5, *Turn a 3D layout animation into a finished shot* | a rough Blender animation, made real, in 1920 × 1088 | 3 min |

1. **A picture first, always.** The agent writes the picture's sentence from the shot's and from the film's look, and books it. The person sees it, keeps it or asks again. A wrong picture costs seconds, a wrong clip a minute.
2. **Then the movement, the cheapest that does the job:** the film's own camera over the picture (nothing to book), or a clip that starts on it.
3. **Shots that belong together:** the same reference pictures (a face, a place) go with each booking of the film, and *between two pictures* starts a shot where the one before ends.
4. **Waiting is shown in the list:** *2 before you, about 4 min*. The job goes on if the app is closed; the client already follows jobs that way (COMFYQ_FOLLOW_PLAN).
5. **A class:** one clip for each of 30 people on one RTX 5090 is 25 minutes, one picture for each is 3. So the agent proposes pictures by default, and says the wait before it books a clip.

What exists already: the bookings from this computer to ComfyQ's own machines, the jobs followed across a restart, the results kept in the person's folder. What is new: a booking that belongs to a shot, and a
picture of the film sent as a clip's first picture. privacy.md speaks today of *Generate* and of Open WebUI's tool: this third way in needs its own line there, and your yes, before the code.

### Blender: scenes, cameras, light

1. **The agent writes the shot's scene as a script** (`scene.py`), **with a small library of ours**: things that stand on their foot, a turn about an edge, a fall, a light that shows, and a camera that finds by itself
   the place from which the subject is whole from the first picture to the last. **A Blender without a window** runs it, saves `scene.blend` and draws the pictures; the client joins them. The person's own Blender,
   if it is open, is left alone.
2. **A check by code**, whose words go back to the agent: a thing out of the picture, hidden or never moving, a camera that goes through a wall, a block that hangs in the air, a black picture.
3. **A draft first,** in two seconds: grey light, true colours, enough to judge. Then the real light.
4. **The agent looks at nine pictures of its draft** and corrects itself, twice at most. This is what makes the shots right (below), and it needs your yes: question 5.
5. **Open in Blender** gives the person the scene to change; saving it draws the shot again.
6. **physika** for cloth, jelly and liquids: with its guide in the instructions, Qwen4 succeeded 6 times out of 6 ([RESULTS](../spike/RESULTS.md)).

**Measured on 2026-12-30** (Qwen4 on the Spark, ten French sentences written before the library was tuned; RESULTS ▸ *A film's shot made in Blender*):

| | Right to the eye, of 10 | Time for a shot |
|---|---|---|
| The model alone, writing for Blender | 4, then 4 | 45 s |
| With the library and the check | 7, then 5 | 30 to 40 s |
| **And the look at its own draft** | **8, then 7** | 1 min 30 to 3 min more, 7 min at worst |

![Ten sentences, ten drafts, four pictures of each](../reports/assets/2026-12-30/blender-ten-shots.webp)

So a shot is shown in half a minute, as a draft; *Improve* takes a few minutes more; and *Redo* draws again another way. The train failed every time, and that was the library's fault, not the model's: its `group` put the wagons in the wrong place (mended the same afternoon). All ten programs ran at the first or second correction in every
case: **a program that runs says nothing about the picture.** This afternoon, before the library, all ten ran and two were right.

**Decided** (the owner, 2026-12-30 16:19): a Blender in the background may make a film's shots, only while Preferences ▸ Blender is on. It doesn't disturb the Blender the person has open, and it can be stopped. The risk is the one
the Blender tool has already: Blender runs a program written by the model, on the person's computer. So the project's folder holds the program, to read. The chat's Blender tools don't change.

### Without Blender: the same words, in our own window

Your question of 16:19: *"Is there a way be bundle it with our install so if someone does not have blender or does not want to install it we can run this directly"*, about [sculta](https://github.com/wrong-nebula/sculta). The whole
answer, with its measures: [SCULTA](../research/SCULTA_2026-12-30.md). In short:

- **three.js, which LlmOnLan ships already, can draw these shots.** The library written for Blender was written again for it, with the same words (`box`, `turn`, `drop`, `camera`…), the same check, the same look at nine pictures.
  **On ten new sentences, after the look at its draft: 7, 7 and 6 right of 10** in three draws, where Blender's path got 4 and 6 on the same
  ten. One pair of eyes counted, and knew which was which. So for simple shots three.js is about as good. A first draft takes 13 to 20 s, the look 45 to 95 s more.
- **It is faster and safer.** 4 s of film (100 pictures of 1280 × 720) are drawn in 1.0 s on the PRO 6000, 1.2 s on the small graphics inside this computer's processor, 1.9 s with no graphics card at all, against 10 to 20 s for
  Blender on the PRO 6000. **On a student's laptop** (your test, 18:12 the same day, a MacBook M1): the 100 pictures take 1.6 to 1.7 s, and the shots play at the screen's full 60 a second. And the model's program runs in a
  page that can reach neither the disk nor the network, where Blender's can do all that the person can.
- **What Blender keeps:** true light and glass, cloth and liquids, a scene the person can open and change by hand. So Blender becomes the *better picture* of a shot, never a condition to make one.
- **sculta makes the objects these words can't:** a gear, a twisted vase, a part to print. It adds 3.1 MB, starts in 40 ms in the same page, and its engine can reach nothing at all. But it makes still objects only, and it is 28 days
  old. In LOL Vibe, with our guide, Qwen4 got 9 of 10 objects right at the first answer. You said yes to bundling it (17:39): step 7b.

### The two together

**Blender decides the movement, ComfyQ the look.** Blender draws the shot in grey, camera and places right, in seconds. A ComfyQ picture made from its first picture gives the look. The *layout* card makes the finished shot from
both. ComfyQ's session ran that card once, on 2026-12-22, and looked at the result. It is the nearest thing here to a film of quality with a camera one decides.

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
     window: step 5.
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
1c. **People who really sit, walk and differ from one another** (the owner, 2026-12-30 13:40: this first). Size **M**.
2. **The shot list as a file**, the project's folders as above, and *Redo* on one shot, still inside LOL Vibe. Size **M**. *Done when:* changing one sentence remakes one shot, and the others are the same files as before.
3. **The tabs' names and order**, in one piece with the help, the lessons and the tests. Size **S**. After v0.2.33.
4. **Open in EffectCraft, draw over in AniCraft.** Size **M**. *Done when:* on a computer with both apps, a person opens a shot from the list, changes it, saves, and sees it changed in the film; then *Redo* keeps their work.
   - **As built** (2026-12-30, on the branch `motion-looks-at-its-film`, released in v0.2.37; [client](../context/client.md), *A shot changed by hand*): the two buttons in each made shot, a switch for each work, and `src/main/handWork.ts`, which draws a work again
     when it is newer than what it gives.
   - **Tried with the two real command lines**, no window opened (EffectCraft 0.27.0, AniCraft 0.3.0, Windows): the project made in 0.4 s; a save in EffectCraft is in the film's folder 1.4 s later; a drawing 0.24 s later; the shot replaced: drawn again under the
     same project, whose file did not move; AniCraft's guide replaced, the person's layer and its export the same to the byte. In the client's test (`k51-c`) the two command lines are stand-ins that give files the real ones made.
   - **A work somebody else made** (review of 2026-12-31): it is drawn by itself only when all it names is in the film's folder; a file from elsewhere on this computer waits until the person opened that work from here; an address of the network is refused.
     An `.ecproj`'s expressions run in EffectCraft's own JavaScript, which has the project and no file nor network (read in its source, v0.27.0); an `.anicraft`'s scripts are not run by its export, and their calls to the outside are refused.
   - *Not checked:* the two programs' own windows (a person must: HUMAN_TESTS), a Mac (EffectCraft's command line is a separate download there), Linux. *Not built:* the agent changing a work by words, Blender and LOL Vibe in *Open in* (steps 7 and 7a).
5. **The window**, LOL Motion, from the drawing of the sum-up page (2026-12-30): the list on the left, the shot in the middle with *Open in ▾*, a strip of pictures under it, the agent on the right. Size **L**. *Done when:* you
   make a film without touching a file.
6. **ComfyQ as a maker.** Size **M**: the bookings exist. *Done when:* a film holds a picture and a clip ComfyQ made, asked by a sentence in the list, with the wait shown.
   - **As built** (2026-12-31, on the branch `motion-looks-at-its-film`, released in v0.2.37; [client](../context/client.md), *A shot made by ComfyQ*): **Made with** ▸ *A picture or a clip, by ComfyQ*. A picture first; each picture asked for is kept, and the
     person chooses the one in the film; then the film's own slow camera over it, or a clip that starts on it. The words ComfyQ is told are written by the farm's model from the shot's sentence and the film's look, and the person can change them. The wait is on the
     shot's line, and the job goes on when the app is closed (`shotJobs.ts`, `comfyqShots.ts`; a job is never booked twice after a restart).
   - **A picture may be booked by the agent, when the person asked for ComfyQ; a clip only by the person** (the session's reading of the owner's yes and of the sentence below: *"once you or the agent you asked books it"*). The agent writes `"maker": "comfyq"` in the list; when the person's own message named ComfyQ,
     LlmOnLan asks for the first picture of those shots, one at a time, never again after a failure, a refusal or a **Stop**. What a film's texts say doesn't count: somebody may have sent the film. Harness `k51-l`.
   - *Held by:* `k51-e` and `comfyq-shots.test.mjs`, on a stand-in of ComfyQ. **Never tried on a real ComfyQ machine**: a person must (HUMAN_TESTS).
   - *Left out:* the same reference pictures for the shots of one film, a clip between two pictures, the rough Blender animation made real, the clip's own sound. (A title over a shot of ComfyQ's was left out too: built 2027-01-01, step 8 of [MOTION_IDEAS_PLAN](MOTION_IDEAS_PLAN.md).) One job at a time for each computer: the machines are the whole school's.
7. **Blender as a maker** (your yes: 2026-12-30 16:19). Size **M**: the library, the check and their test exist as an experiment ([lol3d.py](../spike/runs/motion/lol3d.py)). *Done when:* the farm's model makes 8 shots out of
   10 right on ten sentences written beforehand, twice in a row, with a first draft in under a minute. Today: 8, then 7.
   - **7 as built** (2026-12-31, on the branch `motion-looks-at-its-film`, released in v0.2.37; [client](../context/client.md), *A shot drawn by Blender*): the agent writes `scene.py` with the words of `lol3d.py`; Blender runs it without a window, checks it, draws it; what is wrong goes back
     to the agent twice at most. Harness `k51-f` on a stand-in, units `blender-shots.test.mjs`, and the real Blender 5.1.1 on this computer's processor: four small films of ten pictures (one of them tall, two from scenes the farm's model had written), and a program with an error.
   - **Its *Done when* is not measured:** 8 right out of 10, twice, and the time of a first draft, need the graphics card. The bench is ready to run (its text is with this session's notes). Until then the figures are the experiment's: 8, then 7.
   - **Its size and its limit:** Blender draws 1280 pixels on the long side, for a film of 1920 (the shot is a little softer than the drawn ones), and a shot that takes more than 20 minutes is stopped.
   - **The program runs with the person's rights**, only while Preferences ▸ Blender is on. Opening a film runs nothing. It runs at once when this LlmOnLan's agent has just written it and it only draws (`onlyDraws`; 367 of 372 scenes the farm's model wrote for the experiment pass it, and the
     five others ask for Blender's handlers or a hidden import); any other program asks first, and a film that was not begun here asks once ([client](../context/client.md)).
   - *Left out:* the quick grey draft and *Open in Blender*, cloth and liquids (physika), a title drawn over the shot. *Not checked:* EEVEE through this door, a Mac, Linux.
   **7a. The same shots in our own window first** (your yes: 2026-12-30 17:39), for every computer: size **M**, the library and its test exist too ([lol3d.js](../spike/runs/motion/lol3d.js)). Blender then draws the same shot better, where it is
   installed.
   - **7a as built** (2026-12-31, on the branch `motion-looks-at-its-film`, released in v0.2.37; [client](../context/client.md), *A shot in 3D*): **Made with** in the shot's fields, the page's words in `assets/agent-page/lol-scene.mjs` (from `lol3d.js`), the skill `motion-3d`.
     It is a shot like the others: the film's colours and title, the same check, the same look, the same .mp4. Harness `k51-d`, units `lol-scene.test.mjs`.
   - *Ten sentences, by the farm's model (2026-12-31, spark-59f9, five shots a film):* right to the eye 6 and 8 of 10; then the check and the skill were corrected on those faults, and two more rounds gave 10 and 7. Eight of ten **twice in a row on one version is not reached**, and what
     those two found (two false remarks of the check, a platter whose turn nothing showed) is corrected since and not measured again. The judge had written the corrections, and the sentences are the ones they were made on. A first draft of five shots took 152 to 391 s, two films at a time.
   - *Left out:* `solid(…)`, a thing of sculta's in a film: sculta's web version asks for its parts by bare names, which the film's one-line page does not resolve. *Not checked:* a Mac, Linux; on Windows it draws without a graphics card too (slower).
   **7b. sculta comes with LlmOnLan** (your yes: 2026-12-30 17:39): its web version 0.6.0, unmodified, copied into a project's `vendor/sculta/` the first time a page asks for it, as three.js is; a guide that LOL Vibe's agent reads when it is asked for a solid object or a part to print;
   later a word of 7a's library (`solid(…)`) so that a film's shot can hold one. Its programs for Windows and the Mac are never shipped. Size **S**. *Done when:* the farm's model, asked for ten objects in LOL Vibe, makes a page where each turns and can be saved for a 3D printer, and at least 6 of 10 are right to the eye.
   **LOL Vibe's part is built and holds this** (2026-12-30: 9 of 10, the ten saved as closed files; [SCULTA](../research/SCULTA_2026-12-30.md), part 5), released in v0.2.33. The word for films comes with 7a.
8. **The two together**, and EffectCraft and AniCraft as makers from a sentence. Size **M**. *Done when:* a film holds shots from four makers.
9. **Sound:** a voice, music (ComfyQ has two music cards), cuts on the beat (beats found on this computer, see [the vision and sound
   plan](COMPUTER_SENSES_PLAN.md)).

## Limits to know

- **A class of 30** making films at once has not been measured. The pictures are made on each person's computer; the
  model and ComfyQ are shared, and ComfyQ makes one job at a time per machine.
- **Blender:** students run it themselves or borrow a school machine (your answer, 19:46).
- **Privacy:** in LOL Motion, small pictures of the film go to the farm's model by themselves after the agent has drawn shots (*The look*, below; the sentence is in
  [privacy.md](../context/privacy.md)). In LOL Vibe nothing of a film does. The page check sends words, and only when the person presses *Try to fix the errors*; the contact sheet
  goes when they press *Annotate* and *Send to the agent*, which privacy.md already covers. Each new maker follows its own rules.

## The look, as built

*(2026-12-30, on the branch `motion-looks-at-its-film`, released in v0.2.37; question 5's yes. How it works: [client](../context/client.md), *The look*.)*

- **When the agent has drawn shots**, the farm's model gets small numbered pictures of those shots, two for each, on one sheet of twelve at most. What it finds goes to the agent as a message one can read in the chat, for those shots alone. Twice at most.
  A line under the film says that it looks, **Stop looking** ends it, and the film plays meanwhile.
- **It thinks first, and that takes 45 to 105 s.** On eleven films already made, each remark judged by one pair of eyes that knew which way it came from: without thinking about 8.5 of 33 were true (2 to 7 s), and it found faults in good films; with
  thinking about 10 of 13.
- **Does it make a film better? Mostly.** Five new films asked of the farm's model on 2026-12-31, each shot it corrected shown before and after in an order drawn at random, judged by one pair of eyes: of 7 shots corrected in four films, **5 better, 1 the same,
  1 a little worse** (a table where there was none, trumpets in the hands and not on the ground, a robot seen whole; and a notebook that floats in front of the person who was to carry it). The fifth film was never made: the agent had written no shot when the
  bench's 20 minutes ended, before any look. Seven shots are few: it is a sign, not a proof.
- **What it misses, thinking too:** faces under a big word, two people one inside the other, a tiny person where a drop of water was asked. A film it finds nothing in can still have faults.
- **It never judges movement**, nor what a person did by hand. A model that sees no pictures is not asked, and nothing is said.
- **Words hard to read:** the film's style now puts a ground behind a text that stands on a colour too near its own (`ground()`, in every style), and the shot is looked at again. *Known gap:* in the two-ink print, a title in one ink on a ground of the same ink is not seen by the check.

## Questions

1. ~~Start step 1?~~ Yes (2026-12-29 20:22), done.
2. ~~A real brief for the third film.~~ The default was taken: a 30 s presentation of LlmOnLan for the school's teachers.
3. ~~Would you show one of the three to a class?~~ Not these: *"pretty basic"* (2026-12-30). Step 1b.
4. **Would you show one of the films of step 1b?** If not, what is missing: the drawing, the movement, the sound, the writing?
5. ~~May the agent look at its own film, by itself?~~ **Yes, in LOL Motion only** (2026-12-30 19:21), with the sentence below. Built 2026-12-30 (*The look, as built*). Before, it got the check's words and no picture, unless a person sent one. Measured on Blender's shots: 6 right of 10 without the look, 7 or 8 with it. It is a new automatic
   sending, so a sentence for privacy.md: *"While a film is made in LOL Motion, small pictures of the film go to the farm's model, which looks for faults in them. The farm keeps nothing of them."* *Recommended: yes, for LOL Motion only. Default: no.*
6. **Open fonts and music inside the app?** Each is a file to ship with its licence. *Default: no, the computer's fonts and the project's own sounds.*
7. ~~May Blender work in the background for a film's shot?~~ **Yes** (2026-12-30 16:19), only while Preferences ▸ Blender is on, with the program kept in the project. Built 2026-12-31 (step 7).
8. ~~May a film's shot be booked on ComfyQ?~~ **Yes** (2026-12-30 16:19), with this sentence, in privacy.md since step 6: *"When a shot of a film is made by ComfyQ, its sentence, its choices, the pictures of the film it starts
   from and the name LlmOnLan go to a ComfyQ machine of this network, once you or the agent you asked books it."*
9. ~~May the 3D shots be made in our own window first, so that nobody needs Blender?~~ **Yes** (2026-12-30 17:39): step 7a. Blender then serves for a better light, cloth and liquids, where it is installed.
10. ~~May sculta come with LlmOnLan?~~ **Yes** (2026-12-30 17:39: *"we should bundle sculta"*): step 7b.
