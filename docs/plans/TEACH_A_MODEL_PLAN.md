# TEACH_A_MODEL_PLAN: teach the Computer to recognise your things, and to follow where they are

**Status: steps 0 to 2, the measure of step 3 and, after step 2, step 4: approved by the owner, 2027-01-01 (22:58, *"yes to all"*, to what each question recommends). People are not taught by name; step 7 waits for step 4's result. Before a step ships: its sentence for `privacy.md` and the publication of its files, each with a yes of its own.** Written on 2027-01-01 (it replaces the version of 2026-12-29, never answered). The owner, 2026-12-29 (20:22): *"I want a way to teach, or autolabel with a condidence"*, and
*"we need to think of a way of teaching a model, and a way to run the taught models, I think this belongs in lol
computer"*. And on 2027-01-01 (21:41): *"What about yolo libre 2026 ? What about teaching it to recognize a specific object and track it's position ? Can we
also borrow things from openCV ? => we will get to the tests with real camera later."*

**Where it stands, 2027-01-02 (01:07):** steps 0, 1, 2 and the measure of step 3 are done, on drawn films ([the numbers](../spike/results/teach-2027-01-01/README.md)). *My picture* meets every bar. *Printed tags* meets every bar but one: the whole angle is within 5° in
93.1 pictures of 100 (94.8 over four draws), because a tag that faces the camera says its nod and its swing badly when the lens bends; its turn and its place are right. The two jobs are in the code and **offered to nobody**: they appear the day `senses.ts` has an address
for OpenCV's file, which needs the owner's yes, like the sentences below. That change is ready on the branch `teach-tags-shown`. Step 3: **five pictures a name are enough** for the small comparer (right 95.9 %, wrong in 1.6 of 100 when sure); Qwen4 does better with three
(60 of 60), in a second and a half. Its two boxes are not built.

Part of [the overview](NEXT_CHAPTER_OVERVIEW.md); it goes with [the Watch box](COMPUTER_SENSES_PLAN.md). The research, with every link:
[TEACH_TRACK_OPENCV](../research/TEACH_TRACK_OPENCV_2027-01-01.md), and before it [LIVE_TEACH_EXPORT](../research/LIVE_TEACH_EXPORT_2026-12-29.md).

## The three answers

1. **LibreYOLO26 is already in the *Watch* box** (*Objects*, 80 everyday things). **Yes, it can be taught your object**, and the taught file is yours. It needs labelled pictures and a big graphics card. Nobody says how many pictures, nor how many minutes: we
   would measure it.
2. **To follow one precise thing, teaching a model is often the long way.** A poster is learnt from one picture. A printed object is followed by a tag stuck on it.
3. **Yes, borrow from OpenCV: two things, in one file of 11 MB.** Finding a picture you give it, and reading printed tags. The rest we have, or it is a few lines.

## The ways

| | You show it | It gives back | Good for | Fails when | **A plain grey print?** | Costs |
|---|---|---|---|---|---|---|
| **A. Printed tag** | a sheet we print, stuck on the thing | which one, where, how far, all its angles | any object; several at once; a table with things to move | a finger covers its edge; too small, too far, moved fast | **yes**, tag on it | 11 MB, no teaching |
| **B. One picture** | the file of your poster or card | its four corners, its turn, its tilt | a poster that comes alive, cards, covers | the poster is nearly empty, repeats itself, shines, is folded | no | the same 11 MB |
| **C. A colour** | a click on it | the middle of the patch | a bright object on a calm ground | the light changes; the same colour elsewhere | no | nothing |
| **D. By example** | about ten pictures a name (to be measured) | **a name**, how sure, or *I don't know*. Not where | *which of my five objects is this?*, a pose, a sound | two things look alike; several are in the picture | perhaps | 4 MB |
| **E. LibreYOLO26 taught** | labelled pictures: from 400 a name on a calm background to 1,500 and more on varied ones, by others' tests (to be measured); or **its 3D file** | a box round each one, several at once | your objects among others, at any place | another light or place than in its pictures; very simple shapes | **perhaps: step 4 tells** | a big card, minutes to hours |
| **F. Followed from its 3D file** | the 3D file | place and all the angles, no tag | the same, with nothing stuck on | not in our window: [PRO 6000 only](../research/TRACKING_6DOF_2026-12-30.md) | yes, 1.2 mm on a drawn film | part of it is for research only |

**No speed on a MacBook M1 is known for A, B and D.** *Objects* runs there at 25 pictures a second; a taught file (E) has the same shape, and was not measured either.

## Recommended order

**Tags, then a poster, then examples, then the 3D file.** The first two need no teaching at all; the last is the most beautiful and the least sure.

No real camera before you want it: each step is judged on **films we draw, where the true place is known in every picture**, as for the test of the cups. Each film also gets what a real camera adds: grain, blur, a lens that bends the lines. The bars below are proposed; a step
that misses its bar is shown to you, not shipped.

0. **The films and the engine (S).** We draw them: a tag turned, moved fast, half hidden, from 30 cm to 1.5 m; a tag seen straight on; a busy poster, one with letters only, one nearly empty, and another busy one that is not yours; and the same scenes **with nothing to find**. OpenCV is opened in our closed page.
   *You see:* the films, and a table: found, how far off, how long each look takes on this computer. *Done when:* the table is full, and OpenCV has asked nothing of the network.
   *Later, from you:* the same page opened once on the M1, ten minutes, as on 30 December.
1. **Printed tags (M).** A new job of *Watch*, and a sheet of tags to print with their size written on it. *You see:* you move a cup with a tag on it, and a drawing turns with it. A ready graph: a table where each object is a sound or a colour.
   *Done when, on the films* (where the camera's angle of view is known exactly): where a tag of 5 cm is whole and closer than 1 m, it is read in 95 pictures of 100, and in the middle its place is right within 2 cm and its angle within 5°; the wrong angle (a tag seen straight on can flip) comes less than once in 100; **nothing** is found
   in the films without a tag.
2. **My picture (M).** You drop the file of your poster. The box shows the details it can hold on to, and says at once *good*, *weak* or *too empty to follow*. *You see:* your poster, on a wall or in the hand, with an animation that stays on it.
   *Done when, on the films:* the busy poster is found in 90 pictures of 100 up to a tilt of 50°, its corners within 5 points of a picture 640 wide; the empty one is refused before any camera opens; another poster is never taken for yours.
3. **Teach and Recognise, by example (S to measure, then M).** Two boxes: ***Teach*** holds the examples, the names, the try-out and the check; ***Recognise*** gives a name, how sure, and *I don't know*.
   First the measure, on drawn things: ten, some alike, 1, 3, 5, 10 and 20 pictures each; Google's small comparer, then Qwen4 shown the same examples. *You see:* a table that no page gives, then five objects taught with the webcam and a lamp that changes with the one
   you show. What you taught is **a small file in your data folder**: your examples and their names. You can give it to someone, or put it in [an exported app](EXPORT_PROJECT_PLAN.md). *Done when:* the table says how many pictures are enough and how often a *sure* answer is wrong. Later, with a real camera: someone who has never seen it teaches five objects in five minutes.
4. **From the 3D file to a taught LibreYOLO26 (M, an experiment on the PRO 6000).** Blender draws your object in hundreds of places, lights and materials, writes the labels itself, and the model learns from them. *You see:* your print with a box round it, in a film it has
   never seen. *Done when:* a table for 200, 400 and 1,500 pictures: minutes, and how many of the film's pictures are right. Bar: 8 of 10, and at most one false box in 100 pictures without it. A picture is right when the box found and the true one share at least half of what they cover together. **The film is drawn by another program than Blender, and still it only proves half:** in the
   published tests, a good score on drawn pictures said little about real ones, and in one of them fifty real pictures helped more than 45,000 more drawn ones. The real answer waits for your camera and one of your prints.
5. **Auto-label a folder (M).** You drop 300 pictures. Qwen4, or what you taught, proposes a name for each. The sure ones go through; the others wait for you, the least sure first, because those teach the most. *You see:* the same pictures sorted by name, and a table. *Done when:* 300 pictures are sorted in less than a quarter of the time by hand, with the
   mistakes counted.
6. **Poses and sounds by example (M)**, on step 3's boxes. *You see:* you raise an arm, or clap, and a page answers. *Done when:* three poses and three sounds are taught and drive a page.
7. **Later, if step 4 works: a class teaches one model together.** Thirty students, ten pictures each, one model for all. It may fit in an hour; thirty models do not (our estimate). *You see:* each laptop finds the class's five objects, from one file. *Done when:* from the first picture to the file on every laptop, under an hour, with the film's bar of step 4.
   **Not before a yes of its own:** the farm would hold the pictures while it learns, and the prime directive's n° 3 says that it stores nothing: question 4.
8. **A language model, for one job.** Kept from the first version, and last: ten good examples in an *Instruction* box do much of it, and [HELPER_MODELS](HELPER_MODELS_PLAN.md) found Qwen4 hard to beat.
   *You see:* a table, the taught small model beside Qwen4. *Done when:* we know if a tiny taught model beats Qwen4 on one narrow job.

*A colour* (C) needs no step: a ready graph, like *What changed?*, if you want it.

**The steps of the first version:** 0 and 1 are 3 here, 2 is 5, 3 is 6, 4 stays 4, 5 is 8.

## The confidence, made honest (unchanged)

Most tools show *94 %* and it means little.

- **"I don't know" is an answer.** Below a line you can move, it doesn't guess.
- **The number is checked.** You label thirty new pictures yourself, and the box says: *"when it says it is sure, it is right 28 times
  out of 30"*. Without this check it writes *not checked* beside its numbers.

## Borrowed from others, as ideas

From Teachable Machine: one button held down to show examples. From MindAR: show the details of a picture before it is used, and wait a few pictures before saying *found* or *lost*. From Lens Studio: ask the printed height, so that distances are true.

## What would be downloaded

Nothing before your yes. For the steps people use, we would publish the files ourselves with their licence texts, as for the *Watch* box; that publication is its own yes.

| For | File | Size | Licence |
|---|---|---|---|
| 0, 1, 2 | OpenCV 4.14.0 for the browser | 11.1 MB | Apache 2.0 |
| 1, only if OpenCV's angles tremble too much | AprilTag's own reader | 0.2 MB | BSD |
| 3 | Google's MobileNet V3 Small comparer; its engine is in the *Watch* box already | 4.1 MB | Apache 2.0 |
| 3, only if that one is not enough | DINOv2 small | 24 to 44 MB | Apache 2.0 |
| 4, on the PRO 6000 only, in a scratch folder | LibreYOLO's library with PyTorch | a few GB (not measured) | MIT, and PyTorch's own |
| 4 | LibreYOLO26 to start from, sizes n and s | 14 and 37 MB | Apache 2.0 |

**Why OpenCV 4 and not the new 5:** the browser file of version 5 is 5 MB bigger and has lost one of the two ways of finding a picture.

## People

Taught with pictures of Paul, such a tool says *Paul*. The law treats recognising someone by their face as a special case, and a
school more so (not legal advice). You wrote *"not only faces objects, poses"* and *"a way to teach"*. That can include faces, and
I'm not sure it does, so I ask (question 2). In every case: no emotion reading, no filming of a class, and the pictures stay on the laptop.

## Privacy: the sentences to add

Steps 1 and 2, after the *Watch* box's own sentence:

> *Watch* can also follow a printed tag, or a picture you give it. This is done on this computer: the picture you give is kept in the graph, in the data folder, and is not sent. It goes with the graph if you give somebody its file.

In the sentence on what *Watch* downloads at the first Start, *(a hand, a body, a face, objects)* becomes *(a hand, a body, a face, objects, a printed tag, a picture of yours)*, and *15 to 45 MB* becomes *11 to 45 MB*.

Steps 3 and 5:

> *Teach* and *Recognise* work on this computer: the examples are kept in the data folder and are not sent. What they need is downloaded once, from LlmOnLan's own page on GitHub. *Auto-label* with the
> farm's model sends each picture of the folder a person chose to the farm, which keeps nothing.

Step 4 is done by us, with our own objects: nothing to add. Step 7 would need its own sentence and its own yes.

## Questions

1. **Steps 0 to 2, with OpenCV downloaded for our tests (11 MB), then the measure of step 3, with Google's small comparer (4 MB)?** Recommended: yes. Default: nothing starts.
2. **May people be taught by name?** Recommended: **not by us for now**: the box says it isn't made for it. The other choice: only
   for experiments, with adults who said yes for their own face. Default: the first.
3. **Step 4, the 3D file experiment, after step 2?** Recommended: yes, with the 3D file of one real print of yours, so that the camera test can follow one day. It downloads a few GB on the PRO 6000, in a scratch folder. Default: it waits.
4. **One day, may a class's pictures go to the farm to teach a model there?** The farm would hold them while it learns; the prime directive (n° 3) says it stores nothing, so this is yours alone to change. Recommended: decide after step 4's result. Default: no.

## For whoever builds it

- **The camera's angle of view** decides the distance: believe 60° where it is 70°, and every distance is a fifth too long. Idea, not tried: the person holds the printed sheet at a measured 50 cm once, and presses. Until then the box says *about*.
- *Watch* looks at pictures 640 wide (`LOOK_WIDTH`, `graph/parts/watch.mjs`): a tag of 5 cm at 1 m is then about 28 points wide. Tags need the camera's 1280.
- Several tags on one object, known together, answer the covered edge and most flips. Count the flips in the score, apart from the other errors.
- OpenCV runs in the worker of the closed page (`sandbox/eye.js`), one file, no thread, no request: read in its sources, **not run**. It writes some of its functions as it starts (`new Function`), which that page allows.
- A taught file meets two habits of today's code. `eye.js` takes class 0 for a person and gives it no colours, so `graph/follow.mjs` would forget a student's first object after 1.5 s. And `src/main/senses.ts` refuses, rightly, any file without our sum: a person's own model needs another door, from the
  data folder, opened in the same closed page.
- The films: `docs/spike/runs/tracking/film.py` writes the true place of an object in each picture (Blender); `docs/spike/runs/drawn/` draws with three.js, for step 4's judge.
- BlenderProc and SynthRender (GPL-3.0) do step 4's drawing. We can run them, not ship them; `film.py` is the shorter way.

## Not found

The pictures and minutes LibreYOLO26 needs for a new object; the speed of tags and posters in a browser, on an M1 or elsewhere; how exact a tag is with an ordinary real webcam; how many examples a small comparer needs. Steps 0, 3 and 4 measure them, except the real webcam.
