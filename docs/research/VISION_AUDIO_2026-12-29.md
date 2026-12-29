# Vision and sound: what exists, what we may use (2026-12-29)

The owner asked for this research (18:29 and 19:46: *"online research about sota computer vision ml and object recognition is
mandatory here"*). It feeds [COMPUTER_SENSES_PLAN](../plans/COMPUTER_SENSES_PLAN.md) and is the starting point of the
[weekly watch](WATCH.md). **Read** = the project's own page or licence was opened today, by this session or its explorers.
**Nothing here was run, except Qwen4's boxes.** A speed is its author's claim unless it says *measured*.

Licences, in short: **MIT, Apache, BSD** may be shipped in LlmOnLan. **AGPL and GPL** can't, without opening our whole
app under them. **Non-commercial** licences allow research or evaluation: fit for an experiment, never for something we
hand out.

## 1. Following an unknown object in space (6 degrees of freedom)

The question behind [BundleSDF](https://github.com/NVlabs/BundleSDF): where is this object, and how is it turned, picture
after picture, though nobody trained on it?

| Method | Needs | Licence: code / weights | Speed claimed | Read |
|---|---|---|---|---|
| **BundleSDF** (CVPR 2023) | **a depth camera**, a mask on the first picture; builds the 3D model itself | NVIDIA, non-commercial | "near real-time" | yes |
| **[Metric6D](https://github.com/gaoxiang12/Metric6D)** (Dec 2026) | **an ordinary webcam** and **a 3D model of the object** | MIT / DINOv3; **its renderer nvdiffrast is non-commercial**; SAM 3 for one of its modes | 45 to 48 images/s for one object, 23 to 26 for four to six; a mode for 6 to 8 GB laptop cards | yes |
| **FoundationPose** (NVIDIA) | a depth camera, and a 3D model or reference pictures | NVIDIA, non-commercial | not in its page | yes |
| **Any6D** | one picture with depth | academic and personal use only | none | yes |
| **BoxDreamer** (ICCV 2025) | a webcam and about 5 pictures of the object; **no 3D model** | its own, by registration | over 40 images/s on an RTX 4090 | yes |
| **One2Any, UNOPose** | one reference picture with depth | MIT / not stated | none | yes |
| **GigaPose** | a picture and a 3D model | MIT / not stated | none | yes |
| 6DOPE-GS, Pos3R, Co-op, HIPPo, Point2Pose, ProxyPose | various | **no public code found** | 6DOPE-GS: about 3.5/s | abstracts |

- **[BOP](https://bop.felk.cvut.cz/leaderboards/)**, the field's public contest, on objects never seen before. Metric6D is
  first among the methods using colour pictures only, on its main set (by its own page: 72.2, against 68.2 for Co-op,
  where the best with a depth camera reaches 89.4). **With no 3D model at all**, the best score on another set, BOP-H3,
  is 50.8, at 40 s a picture.
- **Two speeds, not one.** Finding an object from nothing takes Metric6D 8.6 s a picture in the contest; following it
  afterwards is what runs at 45 a second.
- **Two repositories carry Metric6D's name.** gaoxiang12's is the older (created 21 December, 264 stars, still changing);
  zsibot's appeared three days later. Neither calls the other official. **The project is eight days old.**
- **Nothing found is free from end to end** for a webcam and an unknown object. So: an experiment, not a feature.
- **A chain worth trying** (an idea, not tested): one photo → a 3D model (TRELLIS, MIT; or ComfyQ's 3D workflows) → Metric6D
  on a webcam. It would do BundleSDF's job without a depth camera. The open problem is **size**: a photo doesn't say how
  big the object is, so a person has to measure one side.

## 2. Finding things in a picture

| Name | Job | Licence: code / weights | In our window? | Read |
|---|---|---|---|---|
| **RF-DETR** Nano to Large | the 80 everyday things of the COCO list, with boxes | Apache / Apache (its smallest and largest sizes are not) | yes, [ONNX files](https://huggingface.co/onnx-community/rfdetr_nano-ONNX) for Transformers.js | yes |
| **OWLv2** | anything you can name, "a red cup" | Apache / Apache | yes, ONNX files | yes |
| **MediaPipe Object Detector** | everyday things | Apache / Apache for its RF-DETR version; others not read | yes | partly |
| **Qwen4**, our own model | anything you can describe | already served | on the farm | **measured**: 0.2 to 0.6 s a picture; one box compared by hand, right to about 2 px in 1,248 |
| Grounding DINO | anything you can name | Apache | not checked | earlier |
| SAM 3 | the exact outline, from words | Meta's own (use and sharing allowed, with the licence text) | community files | yes |
| EdgeTAM | follow an outline in a video | Apache | community files | yes |

- **New since August, and set aside:** H2-DETR (9 December, the best figures: 61.0) and DEIMv2 are non-commercial; WeDetect is
  GPL; Rex-Omni has its own licence; the Ultralytics YOLO family is AGPL. OpusDet's code is Apache, but its weights say
  "other".
- **So the best we may ship today is RF-DETR**, and nothing newer replaces it. About 15 searches; not exhaustive.
- **No source gives a speed inside a browser window.** It has to be measured.

## 3. Bodies, hands, faces

- **MediaPipe Tasks** (Google): body (33 points), hands, face mesh. Code Apache; the model cards say Apache. Made for the
  browser. The gesture recogniser's card was not read. Google never answered a public question on whether others may host
  the face model.
- **More detail, on a graphics card:** RTMW (whole body), ViTPose, NVIDIA's GEM-X (whole body in 3D, Apache code). Weights'
  licences not all read. SAM 3D Body and Sapiens2 have their own licences.

## 4. "The same one as before", with no name attached

- **Following by position** (ByteTrack MIT; roboflow/trackers Apache) needs no memory of what someone looks like.
- **By appearance:** DINOv2 and SigLIP 2 (both Apache, both with browser files) describe a picture as a list of numbers; two
  close lists are probably the same object. Made for pictures in general, not for people.
- DINOv3 is stronger. Its licence allows use and sharing with its text; another of its pages asks for a *Built with
  DINOv3* mention. To read carefully before shipping.
- **InsightFace's face models are non-commercial**, and recognising a named person is outside the owner's yes of 19:46.

## 5. Depth from one picture

Depth Anything 3: Apache for Small, Base and the two *Large* single-purpose models; the others are non-commercial.

## 6. Sound

| Job | Name | Licence |
|---|---|---|
| loudness, spectrum, brightness of a sound | Meyda, or the browser's own analyser | MIT / built in |
| is someone speaking? | Silero VAD | MIT |
| the notes of a melody | Basic Pitch (Spotify) | Apache |
| the beats of a music | Beat This! | MIT, weights too |
| cleaning a voice | RNNoise, DeepFilterNet | BSD / free to use |
| what is this sound? | PANNs | MIT code |
| who speaks when | pyannote 4.2 | free to use; runs on the farm |
| making music | ACE-Step 1.5 | MIT, weights too |

Set aside: essentia.js (AGPL), aubio (GPL), the Sortformer and madmom models (non-commercial).

## 7. The law, as read (not legal advice)

- **AI Act, article 5(1)(f):** systems that infer emotions in education are forbidden.
- **CNIL, 12 September 2025:** filming classrooms is *"exclu, sauf cas exceptionnels"*. **CNIL, 29 October 2019:** facial
  recognition at the entrance of two lycées could not lawfully be put in place.
- For us: no emotion reading; no camera on a class; numbers, never names; pictures not kept.

## Not checked

Any speed on a school laptop; any of these inside Electron; the RTMW and DWPose weights' licences; MediaPipe's older
detectors; SAM 3.1; a second look at BOP's page for objects without a 3D model on the main set (it showed the same rows as
another page).
