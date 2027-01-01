# COMPUTER_SENSES_PLAN: the Computer sees and hears, live

**Status: step 0 approved by the owner, 2026-12-30 (*"Vision: a yes to measure it … => Yes"*), and measured on this computer;
and on a MacBook M1. Steps 1 to 3 approved by the owner, 2026-12-30 (22:33, *"Yes to all"*: LOL Computer finds and follows objects, bodies and hands), built the same night on the branch `computer-senses`, not released: see
*What was built*. Steps 4 and later: proposed.** The asks: *"object detections with bounding
boxes, 6DOF spatial tracking, media pipe, pose tracking and identification … and also audio algorithms"* (18:29); tracking
in the sense of BundleSDF, and identification *"just for experiments but not only faces objects, poses"* (19:46). Part of
[the overview](NEXT_CHAPTER_OVERVIEW.md); the research is in [VISION_AUDIO](../research/VISION_AUDIO_2026-12-29.md). Teaching
it your own things has [its own plan](TEACH_A_MODEL_PLAN.md), and so has [a live conversation](LOCAL_LIVE_PLAN.md).

## The rule that shapes everything: where does the picture go?

- **On this computer** (points of a body, everyday objects, sound): the camera's pictures never leave it. They are analysed in
  LlmOnLan's own window, and only numbers come out.
- **On the farm** (one picture at a time, when you press): as *Describe a picture* does today.
- **On a big graphics card, live** (tracking an unknown object): pictures would travel all the time. An experiment on one
  machine first; anything more needs a new line in privacy.md and your yes.

## What you would see

**One new box, *Watch*.** You press ● Start; it opens the camera (or reads a video file) and does one job:

| Job | With | Goes out |
|---|---|---|
| **Body, hands, face** | MediaPipe | points |
| **Objects** | LibreYOLO26 (step 0 decided, 2026-12-30) | names of 80 everyday things, with boxes; their outlines later |
| **Find…** (your words) | OWLv2, slower | boxes |
| **The same one again** | position first, then likeness (DINOv2) | *person 1*, *object 2* |

And a second box, ***Listen to sound***: loudness and tone, voice or no voice, the notes of a melody, the beats.

They work as *Converse* does already: they send what they see to the ▶ Live Preview many times a second (so a p5 sketch
can follow your hand), and at most a few values a second to the rest of the graph (so a lamp, a sentence, a DMX light can
react).

## Identification: how I read your answers

**Since 20:22 it has two halves.** You wrote: *"I want a way to teach, or autolabel with a condidence"*. Teaching names is in
[TEACH_A_MODEL_PLAN](TEACH_A_MODEL_PLAN.md). *Watch*, here, only follows; what it follows can be given to a taught model, which
names it.

*"yes just for experiments but not only faces objects, poses"*: I read it as **following without naming**. *Person 1* stays
*person 1* while they are in the picture; an object is recognised when it comes back; a pose can be compared with a model
pose. *Watch* recognises no one by name, and keeps nothing about a person's looks after Stop. Whether people may be taught by name is
question 2 of the teaching plan.

**Never:** reading emotions (forbidden in education by the European AI Act), watching a class.

## Steps

0. **Measure in our own window.** The four jobs, on this computer and **on an ordinary school laptop**: images a second, first
   load, size to download. *From you:* a laptop for ten minutes. *Done when:* a table says which jobs reach 15 images a
   second on the laptop. The others are cut or marked *needs a graphics card*.
   **Added 2026-12-30:** [LibreYOLO26](../research/VISION_AUDIO_2026-12-29.md#added-2026-12-30-libreyolo26-the-owners-find), the owner's find, is in
   the table beside RF-DETR Nano (objects) and MediaPipe (bodies): its two smallest sizes, exported once to ONNX. It would let one small
   file do objects, outlines and bodies. Its figures are its authors' own, so ours decide.
   **Measured here 2026-12-30** ([RESULTS](../spike/RESULTS.md) ▸ *Seeing in our own window*): on this computer's graphics card a
   body at 340 pictures a second, hands at 200, a face at 280, objects at 50 to 55, several bodies at 35 to 41. **LibreYOLO26 takes
   *Objects***: RF-DETR doesn't run rightly on the graphics card in a browser. **MediaPipe stays at version 0.10.35**: from
   1.0.0 it sends use figures to Google. On the processor alone, objects fall to 4.8 a second.
   **Done, on a student's laptop** (the owner's test, 2026-12-30 18:12, a MacBook M1 with 16 GB): a body at 104 pictures a second, a face at 67, hands at 54, objects at 25 with the small model. **These four are live.** Several bodies reach 14, just under
   the bar: offered, marked *slow on a laptop*. The bigger models (12 and 8) are for one picture at a time. Not measured: a Windows laptop with Intel's graphics; the same folder does it (`shell/dist/LlmOnLan-vision-test.zip`).
1. **"Where is it?"** A preset of the Instruction box: a picture and a few words in, boxes out, drawn on the picture. It uses
   the farm's Qwen4, which does it already (0.2 to 0.6 s). No new model, no new privacy line. *You see:* the cups found on
   a photo. *Done when:* twenty of your photos are checked by eye.
2. **Watch: body and hands.** *You see:* a p5 sketch that follows your hand. *Done when:* it holds the laptop's speed for ten
   minutes, Stop turns the camera's light off, and a test shows no picture leaves.
3. **Watch: objects**, and *the same one again*. *Done when:* a cup taken away and brought back keeps its number, eight times
   out of ten.
4. **Listen to sound:** loudness, voice, beats, notes. *Done when:* a light follows the beat of a music.
5. **Three ready graphs and a lesson each:** the pose game, a counter of objects on a table, a drawing led by the voice. *The vision part: approved by the owner, 2027-01-01 (18:21), being built on the branch `vision-graphs`; the one led by the voice waits for step 4.*
6. **The big experiment: follow an unknown object in space.** On the PRO 6000 only, nothing shipped.
   - (a) ~~[Metric6D](https://github.com/gaoxiang12/Metric6D): does it work here, at what speed?~~ **Yes** (2026-12-30): on a film drawn by Blender, where the true place is known, 1.2 mm and 1.1° in the middle, 29 to 40
     pictures a second, never lost ([RESULTS](../spike/RESULTS.md), [the note](../research/TRACKING_6DOF_2026-12-30.md)). Next: a real film from your ZED 2 with one of your printed objects and its 3D file.
   - (b) Our chain: one photo → a 3D model by ComfyQ → the object followed. You measure one side of it with a ruler,
     because a photo doesn't give the size.
   - (c) BundleSDF itself, only if you have a depth camera.
   - *From you:* a yes for the downloads (Metric6D 1.4 GB, and SAM 3 perhaps), a webcam on the PRO 6000, an object you would
     like to track. *Done when:* a film of the object with its axes drawn on it, and a table: speed, losses, what broke.

**Why (6) is an experiment and not a feature:** Metric6D is eight days old, and a part of it (nvdiffrast), like BundleSDF, is
licensed for research and evaluation only. We can learn with it. We can't hand it out.

## What was built (2026-12-30, steps 1 to 3)

- **Step 1, "Where is it?"**: done. A preset of the Instruction box. Twenty pictures checked by eye (ten we drew, ten of this repository, no photo of a person): of 41 things
  to find, 37 boxed rightly, one box too large, three people side by side taken as one; nothing invented where there was none.
  [The pictures and the table](../spike/results/where-is-it-2026-12-30/README.md). They are drawings, not your photos: that check is still yours.
- **Step 2, Watch: hands, body, face**: built. Stop and everything else that must turn the camera off do, and no picture leaves, with a control where a model that tries is stopped (`k55-watch`). The real
  MediaPipe 0.10.35 follows a drawn hand, body and face in the app's own closed page (`k56-watch-real`). **Not held yet:** ten minutes at the laptop's speed; no real camera and no real person were tried.
- **Step 3, objects and *the same one again***: built, by position, then by colour (DINOv2 is not approved for download). On a drawn film the follower had never been tuned on, a red cup
  left ten times and had its number again at each of the ten returns; in two of them the hand bringing another cup carried that number for one or two pictures, so **8 of 10** by the strict count
  (`follow` test). The same at every speed from 4 to 50 pictures a second, on boxes drawn between the film's own pictures (corrected 2026-12-31: it had been scored at five only, and kept 2 or 3 of 10 at a graphics card's speed). [The film and what it loses](../spike/results/watch-cups-2026-12-30/README.md).
- **On a graphics card** (2026-12-31, the RTX PRO 6000, half a minute each, our drawings as the camera): hands, body and face hold the camera's 30 pictures a second. Objects had
  used the processor, 5 a second, without a word: the worker of a closed page has no `navigator.gpu`, the page itself has. The objects' model runs in the page now, and the box says which one it uses
  and why: 30 to 31 a second for half a minute, about 270 MiB of the card. It opens on the thread a ▶ Live sketch draws on (260 ms there, more on a slow laptop), so the watchdogs wait up to 10 s
  while it does. Ten minutes of objects on the card (2026-12-31, 02:08 to 02:18): 30 to 31 pictures a second, but for one reading of 17 while a film was written on the same card; the memory is a sawtooth between 1322 and 1761 MB whose low point did not move (1322 MB in the first half, 1324 in the second). **Ten minutes of hands: not run yet.**
- **The camera when something beside it hangs** (2026-12-31, the released client's new `endGuest` ends every closed page at once): it stayed open 14 to 16.5 s after such an end, now 3 to 4 ms, or about
  half a second when the loop is in another window (`k55-watch`, a stand-in model and Chromium's fake camera). A look over 20 s stops the box alone, and the sketch beside it goes on.
- **Not built:** a video file as the source, several bodies at once, outlines, *Find…* with your words live (OWLv2). *Follow my hand* is the only ready sketch: the three graphs are step 5.
- **Published, 2026-12-31 12:31** (the owner's yes, 12:23): the GitHub release `senses-1` holds nine files and their licences (names, sizes and sums in `shell/src/main/senses.ts`), made the way
  [release.md](../context/release.md) says (▸ *A release that holds files, not the app*). Or eight of the nine fetched from their makers, held to the same sums; only our ONNX copy of LibreYOLO26 would be ours to publish.
- **The licences allow it** (each page read 2026-12-30): Apache 2.0 for MediaPipe, its three models and LibreYOLO26, MIT for the ONNX runtime; each wants its licence text beside the
  file, Apache its NOTICE too. A collaborator of MediaPipe's project, asked about the face model: *"Our source and the models (unless otherwise noted) are licensed under Apache2"*
  ([#6355](https://github.com/google-ai-edge/mediapipe/issues/6355), 2026-10-05). A question about one small geometry file inside that model has no answer yet.
- **Without the face model:** take its line out of `senses.ts`. *A face* then says it is not available and the rest works. Lost: the 478 points of a face (a mask, an eye that opens, a mouth that
  draws). *A body* still gives the nose, the eyes, the ears and the corners of the mouth.

## Choices

- **Where the models come from:** shipped in the installer, or **downloaded at the first use of the box (recommended)**, from
  our own release, with a checked sum. Most people will never open the box.
- **What if a laptop is too slow?** Fewer images a second, said on the box. Not the farm.

## Privacy: the sentence to add (steps 2 to 4)

> A *Watch* box opens the camera, and a *Listen to sound* box the microphone, only after a person presses Start on it. The
> pictures and the sound are analysed on this computer and are neither sent nor kept; only what is found (points, boxes,
> numbers) goes into the graph.

## Questions

1. **Steps 0 to 2 first?** Recommended: yes. Step 0 needs downloads: RF-DETR Nano, MediaPipe's models, and LibreYOLO26's library with four
   small files (14 to 40 MB each; PyTorch comes with it, a few GB, in a scratch folder).
2. *Identification*: answered 2026-12-29 (20:22), names are taught: [TEACH_A_MODEL_PLAN](TEACH_A_MODEL_PLAN.md).
3. **Do you have a depth camera** (RealSense, Kinect, an iPhone Pro)? Default: no, and (c) is dropped.
