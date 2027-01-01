# Teaching one object, following it, and what OpenCV has for us (2027-01-01)

The owner (21:41): *"What about yolo libre 2026 ? What about teaching it to recognize a specific object and track it's position ? Can we
also borrow things from openCV ? => we will get to the tests with real camera later."*

Read on 2027-01-01, from 21:44 to 21:59, for [TEACH_A_MODEL_PLAN](../plans/TEACH_A_MODEL_PLAN.md). **Nothing was downloaded or run.** A figure is its
author's own unless it says *ours* or *computed*. *Read in the code* means that the file on GitHub was opened.

## In short

- **LibreYOLO26 can be taught**, and what comes out runs in our window as it does today. **Nobody says how many pictures, nor how many minutes.**
- **OpenCV has two things we lack:** it finds *one picture* you give it (a poster, a card), and it reads *printed tags*. Both give a true position. Both are in
  its official browser file, 11 MB, free to ship.
- **A plain grey print has nothing to hold on to.** A tag stuck on it is the sure way. Drawn pictures made from its 3D file are the experiment.
- **Drawing more pictures is not the answer; drawing them more varied is.**

## 1. LibreYOLO26: teaching it your object

**Can it be taught? Yes**, with [its library](https://github.com/LibreYOLO/libreyolo) (MIT, 1.10.0, 27 December): one line, and *"your own trained models export the same
way"* to ONNX ([its page](https://www.libreyolo.com/docs/models/libreyolo26)). ONNX is the format our *Watch* box opens already.

| Question | What the sources say |
|---|---|
| Pictures needed | **not stated.** Our best hints are below |
| Labels | one box for each object in each picture: a name, a centre, a width, a height ([format](https://www.libreyolo.com/docs/models/libreyolo26)) |
| Rounds | 100 by default, 16 pictures at once, 640 points wide; nothing frozen ([settings, read in the code](https://github.com/LibreYOLO/libreyolo/blob/release/libreyolo/models/libreyolo26/config.py)). The middle size had about 96 % of its final score after 20 rounds of 100 ([its guide](https://github.com/LibreYOLO/libreyolo26/blob/main/AGENT_GUIDE.md)) |
| Minutes on a big card | **not stated** |
| On a processor, on a Mac | it runs there: *"a GPU changes how long training […] take, not whether they work"* ([FAQ](https://www.libreyolo.com/docs/faq)). **How long is not stated** |
| Outlines, points | both can be taught too: outlines need a drawn outline for each object; points can be any you choose, not only a body's |
| Licence of what comes out | the weights it starts from are Apache 2.0, so the taught file is yours to use, give and sell; the licence text and the notices go with it. *Fine-tuning does not escape* a stricter licence ([its page](https://www.libreyolo.com/docs/licensing)), but this one has none. The caveat its authors state: one of the collections it learnt from (Objects365) is offered for academic use. Not legal advice |

**How many pictures? Two hints.** Both are about other sizes of model or other makers.

- On [RF100-VL](https://arxiv.org/html/2505.20612v3), a test on 100 real collections (164,149 pictures, so about 1,640 each), YOLOv8n scores **54.9 taught on all of them and 20.2
  taught on ten examples a name**. So ten pictures are not enough for this kind of teaching.
- LibreYOLO26's smallest size scores 57.7 on the same test, taught on all ([README](https://github.com/LibreYOLO/libreyolo26)). Its score with ten examples is not given.

**The labelling tool comes with it.** `libreyolo label` is a page in the browser where you draw the boxes ([its history](https://github.com/LibreYOLO/libreyolo/blob/release/docs/adr/0009-librelabel-provenance.md)).
A model proposes, a person accepts: no proposal is ever written by itself. It can be [shared on the local network](https://github.com/LibreYOLO/libreyolo/blob/release/libreyolo/cli/commands/label.py), so a class could label together. It also has a *Boost*: from 8 labelled pictures, one or
two rounds on the processor, the last layers only, *"a couple of minutes on a laptop CPU"*. Its authors call it a probe, not real training ([read in the code](https://github.com/LibreYOLO/libreyolo/blob/release/libreyolo/label/boost.py)).

**Its followers** ([ByteTrack, BoT-SORT, OC-SORT, Deep OC-SORT](https://github.com/LibreYOLO/libreyolo/blob/release/libreyolo/cli/commands/track.py)) are in the Python library, not in the exported file. Our window has its own (`graph/follow.mjs`), so we need none.

**What a class could do in an hour: an estimate, nobody measured it.** Thirty students take ten pictures each, with the class's five objects in them, and draw the boxes: 300 labelled pictures, perhaps 20 minutes. The teaching: another team needed
[about four hours for 4,000 pictures and 500 rounds](https://arxiv.org/html/2506.07539v1), with YOLOv8 on an A100-class card. *Computed from that:* 300 pictures and 100 rounds, about 4 minutes; 1,500 pictures, about 18. So **one model taught
together by the whole class fits in the hour. Thirty models do not.**

## 2. Without training, on a laptop

### One picture you give it: a poster, a card, a cover

OpenCV finds small details (corners, letters, edges), looks for the same ones in the camera's picture, and works out how the flat picture was turned to look like that. It learns from **one** picture.
Its [tutorial](https://github.com/opencv/opencv/blob/4.x/doc/tutorials/features2d/akaze_tracking/akaze_tracking.markdown) does it on a filmed page: about 1,100 details, 410 good matches with AKAZE, 319 with ORB.

- **Gives:** the four corners, so the place, the turn and the perspective; with the printed size, the distance too.
- **Fails on:** a nearly empty poster, one colour, repeated patterns, shine, blur, a folded or rolled sheet, anything with volume. Snap's advice to its own users is the same: *"a lot of detail and contrast"*, *"avoid repetitive patterns"*
  ([Lens Studio](https://docs.lensstudio.com/develop/capabilities/ar/world/marker-tracking)). **For a design school, this matters: a minimal poster is the hard case.**
- **Speed in a browser: no current figure found.** To be measured.

### Printed tags: ArUco, AprilTag

A black square with a code in it. The computer reads which one it is, and from its four corners works out the full position and angle of whatever it is stuck on.

- **Gives:** a number, the place, the distance, the three angles. Many at once.
- **Needs:** the printed size, a margin around it that is not narrow, and the camera's angle of view
  ([OpenCV's tutorial](https://github.com/opencv/opencv/blob/5.x/doc/tutorials/objdetect/aruco_detection/aruco_detection.markdown)). *Computed:* believe 60° when the camera sees 70°, and every distance is a fifth too long.
- **How exact?** [A test of January 2026](https://arxiv.org/html/2601.07723v1), 10,000 pictures **drawn with the settings of a cheap webcam** (640 × 480, a tag of 50 mm, 0.5 to 1.5 m). OpenCV's ArUco: spread of 5.4 mm sideways, 3.8 mm up
  and down, 14.7 mm in depth, and 24 mm too far on average. AprilTag's own program: angles to about 0.1°. **Not a real camera.**
- **With a real camera, less exact:** [a test of 2026](https://arxiv.org/html/2608.28830v1) with a good camera on a stand, tags of 4, 6 and 12 cm, 1 to 3 m away, their true place measured. Half of the tries were within
  40 mm (AprilTag) and 63 mm (ArUco). So: **centimetres across a room**, better near the camera and with a larger tag.
- **The flip.** Seen small, far or nearly straight on, a square has two possible angles, and the computer can pick the wrong one. In that test AprilTag flipped 3 times at 1 m, 27 at 2 m, 94 at 3 m; ArUco 21, 96 and 35.
- **A finger on its edge and it is gone.** In that test, with a tenth of the tag hidden (drawn over the real pictures), AprilTag was read 11 times of 100 instead of 74, and ArUco 23 instead of 58. The remedy is old: **several tags on one object**, one is enough
  ([OpenCV's questions](https://github.com/opencv/opencv/blob/5.x/doc/tutorials/objdetect/aruco_faq/aruco_faq.markdown)).
- **How big?** With an ordinary webcam at 1080p: [7 mm or more at 25 cm, 12 mm or more at 50 cm](https://arxiv.org/html/2605.02901v1), and not while it moves fast. *Ours, computed:* the *Watch* box looks at pictures 640 points wide, where a tag of 5 cm at 1 m
  is about 28 points wide. That is little: this job needs the camera's full 1280.
- **Speed in a browser: none found.**

### Colour and shape

The largest red patch, its centre, its direction. **A few lines of code, no OpenCV needed:** our graph *What changed?* does a neighbour of it already. OpenCV's CamShift follows a patch of colour too. Fails as soon as the light changes or something
else has that colour. Speed in a browser: none found.

### Points followed from one picture to the next (optical flow)

[It looks at where each small patch went](https://github.com/opencv/opencv/blob/4.x/doc/js_tutorials/js_video/js_lucas_kanade/js_lucas_kanade.markdown) between two pictures. **It recognises nothing:** it must be told which points to follow. It supposes that the light does not change and that neighbours move together, so it
loses fast moves and hidden points, and slides away little by little. Its use for us: once a poster is found, follow it smoothly, and look for it again from time to time. Speed in a browser: none found.

### Examples compared by a small model

A small model turns each picture into a list of numbers; the nearest example gives the name. It says *what*, not *where*.

- **We nearly have it.** MediaPipe 0.10.35, which the *Watch* box uses, already contains an *Image Embedder* ([read in its published types](https://unpkg.com/@mediapipe/tasks-vision@0.10.35/vision.d.ts)). It needs one more file:
  [MobileNet V3 Small](https://huggingface.co/litert-community/MediaPipe-ImageEmbedder-MobileNet-V3-Small), **4.1 MB, Apache 2.0**, 3.9 ms a picture on a Pixel 6 phone ([Google](https://developers.google.com/edge/mediapipe/solutions/vision/image_embedder)).
- **DINOv2** small is the stronger candidate on paper: [Apache 2.0](https://huggingface.co/facebook/dinov2-small), 24 MB in [a lighter copy for browsers](https://huggingface.co/onnx-community/dinov2-small), whose own page states no licence. **Not approved for download.**
- Which of the two is good enough on objects that look alike, and with how many examples: **no source, to be measured.**

## 3. OpenCV in the browser

| | |
|---|---|
| Versions | [5.1.0](https://github.com/opencv/opencv/releases) (6 November 2026) and 4.14.0 (19 July 2026) |
| The official file | [4.14.0](https://docs.opencv.org/4.14.0/opencv.js): **11.1 MB**, one file. 5.1.0: 15.9 MB. (Sizes from the server, not downloaded) |
| Licence | [Apache 2.0](https://github.com/opencv/opencv/blob/4.x/LICENSE) |
| Holds | picture details (ORB, AKAZE), matching, perspective, **tags** (ArUco and AprilTag's codes), QR and bar codes, full position (`solvePnP`), lens measurement, optical flow, CamShift, contours ([the list](https://github.com/opencv/opencv/blob/4.14.0/platforms/js/opencv_js.config.py)) |
| Does not hold | SIFT; the good followers of the desktop version (only the old `TrackerMIL`); the camera, files, the graphics card |
| Threads, special headers | none: [the default build](https://github.com/opencv/opencv/blob/5.x/platforms/js/build_js.py) has no threads |
| In a worker | yes, [foreseen in its wrapper](https://github.com/opencv/opencv/blob/5.x/modules/js/src/make_umd.py) |
| In our closed page | **should work, not run.** Its WebAssembly is inside the file, decoded without any request ([read in Emscripten's code](https://github.com/emscripten-core/emscripten/blob/4.0.10/src/preamble.js)); our page allows the rest, [functions written as it starts](https://github.com/emscripten-core/emscripten/blob/4.0.10/src/lib/libembind.js) included |

- **Take 4.14.0, not 5.** Version 5 moved AKAZE out to [its side project](https://github.com/opencv/opencv_contrib/tree/5.x/modules/xfeatures2d/src), so the browser file lost it, and it is 5 MB bigger.
- **The list can promise more than the file holds** ([an old complaint on its forum](https://forum.opencv.org/t/solvepnpransac-not-in-opencv-js-although-in-white-list/2065)). Checked another way: a [packaged 4.12](https://github.com/TechStark/opencv-js/blob/e4baaa26ad/doc/cvKeys.json) wrote down what is really there when it runs, and AKAZE, ORB,
  the tags, `solvePnP` and `findHomography` all are. 4.14's list is the same as 4.12's, line for line.
- **A smaller file:** OpenCV's own script builds one with only the parts you name. It needs Emscripten and an hour of somebody. Nobody we found publishes a current one: [@techstark/opencv-js](https://www.npmjs.com/package/@techstark/opencv-js) is the whole thing
  (Apache 2.0, now at 5.0.0). 11 MB is what MediaPipe's engine weighs already, so we would not build our own.
- **For tags alone, there is a lighter way:** [AprilTag's own program for the browser](https://github.com/arenaxr/apriltag-js-standalone), 0.2 MB (BSD). It gives the position, and the second possible angle. Its compiled file dates from December 2021,
  and its wrapper fetches a script from the internet, which our page refuses: we would write our own. [js-aruco2](https://github.com/damianofalcioni/js-aruco2) is smaller still (MIT), last changed in 2023.

**What OpenCV adds that our own lines do not:** finding one given picture; reading tags with their errors corrected; true position and angle; measuring a camera's lens; following points smoothly between two looks.
**What it does not add:** everyday objects, hands, bodies, faces (what we have is better); a patch of colour; differences between two pictures.

## 4. Drawn pictures, from the 3D file

The idea holds: Blender knows where the object is in each picture it draws, so every label is free and exact. Three published works, all on objects with a 3D file:

| Work | Drawn pictures | On real pictures |
|---|---|---|
| [Parts of factories, June 2025](https://arxiv.org/html/2506.07539v1), YOLOv8, Blender | 400 a name were enough on a controlled background; **at least 1,500** on varied ones | 94 to 99.5 % of boxes right (mAP@50), no real picture used |
| [A soup can, September 2025](https://arxiv.org/html/2509.15045v1), YOLOv11 | 2,106, of which **738 without the can** | 91 % (mAP@50) |
| [A review, May 2026](https://arxiv.org/html/2605.30581v1), plain parts without texture (T-LESS), YOLOv8n | 5,000, then 50,000 | 0.152, then **0.129: ten times more pictures did worse** |
| the same | 50,000, made varied | 0.404; **and with 50 real pictures added, 0.627** |

(The last two rows use a stricter score, mAP@50:95: compare them only with each other.)

**What it takes**, by these works: light, materials, backgrounds, distances and angles that change a lot; other objects in the way; noise and blur on the drawn picture (without them, 96.4 fell to 90.0); light drawn properly (Blender's Cycles) and not quickly (its Eevee: 89.6);
pictures **without** the object. Drawing took 1 to 3 s a picture with ten Blenders at once on a big card.

**The traps:**
1. **A good score on drawn pictures proves nothing:** *"poor predictors of real-world performance"*. Only real pictures do. So our first test can only be a film drawn by *another* program, and it stays a half proof.
2. **Simple shapes are missed**, taken for background (a hook, a pin). Many student prints are simple shapes.
3. **Two parts that look alike** are mixed up.
4. **The print differs from its file:** the colour of the plastic, its layers, its shine, its supports.
5. A few real pictures (fifty, above) change more than thousands of drawn ones.

**Tools:** [BlenderProc](https://github.com/DLR-RM/BlenderProc) and [SynthRender](https://github.com/Moiso/SynthRender) do this, both under GPL-3.0: fine to run, not to put in our app. Our own `docs/spike/runs/tracking/film.py` draws films with their truth already and
could draw these pictures.

## 5. What others do for students and artists

| Tool | How you teach it | Worth borrowing (the idea) | Licence |
|---|---|---|---|
| [Teachable Machine](https://github.com/googlecreativelab/teachablemachine-community) | show it to the webcam: pictures, sounds, poses | one button held down to show examples; all in the browser | Apache 2.0 for its libraries; *"an experiment, not an official Google product"* |
| [ml5](https://github.com/ml5js/ml5-next-gen) | in code, beside p5 | plain names for each thing | its own, with a code of conduct |
| [MindAR](https://github.com/hiukim/mind-ar-js) | give it a picture | it **shows the details it found before you use the picture**; waits five pictures before *found* and five before *lost*; [smooths the trembling](https://github.com/hiukim/mind-ar-js-doc/blob/master/docs/quick-start/tracking-config.md) | MIT; last changed in June 2024 |
| [AR.js](https://github.com/AR-js-org/AR.js) | print a marker | sends people to MindAR for pictures | MIT, on [a marker reader under LGPL](https://github.com/artoolkitx/jsartoolkit5) |
| [Lens Studio](https://docs.lensstudio.com/develop/capabilities/ar/world/marker-tracking) | give it a picture | asks the printed height in cm, so that sizes are true | closed |
| [TouchDesigner](https://derivative.ca/UserGuide/OpenCV) | in Python | it ships OpenCV 4.8.0 whole: the same tags can serve both tools | closed |
| [Apple's object tracking](https://developer.apple.com/documentation/visionos/using-a-reference-object-with-arkit-in-ios) | **give it the 3D file** ([a Mac does the rest](https://developer.apple.com/documentation/visionos/implementing-object-tracking-in-your-app)) | nothing to label | closed; on an iPhone or iPad with iOS 27, not with a laptop's webcam |

## Not found, not checked

- How many pictures and how many minutes LibreYOLO26 needs for one new object, on any machine.
- The speed of a poster or a tag in a browser, on an M1 or anywhere recent.
- How exact a tag is with a **real** ordinary webcam at our distances.
- How many examples a small model needs, and how often it is wrong when it says it is sure.
- OpenCV in our closed page: read, not run. Whether its official file uses the processor's fast instructions (SIMD): the packaged copies do not say so.
- Whether LibreYOLO26 learns from drawn pictures as well as the YOLOv8 and YOLO11 of these papers.
- The papers were read for these figures, not whole.
