# Following an object in space: position and angle (2026-12-30)

The owner (13:56): *"Tracking an object 6DOF, lets go I have zed2 cams from stereolab, and I have a few objects printed with their 3D model
at work, no here though."* This note says what to use, and what to bring back from work. Read: Metric6D's README and licence, FoundationPose's
licence and demo program, Stereolabs' pages. The figures of the table are their makers' own.
**Metric6D was then run the same afternoon, on a film whose truth is known: it follows both objects** (below).

## Having the 3D file changes the choice

BundleSDF (the first find) builds the shape while it follows. With the printed object's own 3D file, a lighter family works: it compares the
picture with the known shape.

| | Metric6D | FoundationPose | ZED SDK 5.6.1 |
|---|---|---|---|
| Needs | the 3D file (`.stl`, `.obj`, `.ply`, `.glb`), an ordinary camera; depth optional | the 3D file or reference pictures, **and depth** (its demo passes it at every step) | a ZED camera |
| Gives the pose of *your* object | yes | yes | **not found in its docs**: it follows people, common objects, and itself in the room |
| Speed, by its makers | 45 to 48 pictures a second for one object, 23 to 26 for four to six; live from a webcam, 30 and more | not read | live |
| Licence | code MIT, weights under DINOv3's licence, but it draws with `nvdiffrast`, which is NVIDIA's and **non-commercial**: so an experiment or teaching, nothing we ship | NVIDIA, **non-commercial** (research or evaluation) | closed |
| Setup | Python 3.10+, CUDA; 1.43 GB, plus SAM 3 to find the object by itself (or a frame you place by hand, without it) | Docker or Conda, CUDA | an installer |

**First to try: [Metric6D](https://github.com/gaoxiang12/Metric6D).** It asks for the least: the 3D file and any camera. It has a live page of
its own, for *"any standard RGB webcam"*, and its makers name a mode for laptops with 6 to 8 GB of graphics memory. FoundationPose
([NVlabs](https://github.com/NVlabs/FoundationPose)) second, if the ZED's depth proves necessary.

**The ZED 2 without its SDK** is an ordinary USB camera that sends the left and right pictures side by side
([Stereolabs](https://support.stereolabs.com/articles/7166665108-can-i-use-the-zed-without-cuda)): the left half is enough for Metric6D, which only
asks for the camera's angle of view. With the SDK you'd get depth too. Whether SDK 5.6.1 still supports the first ZED 2 isn't said on the pages read.
Its docs give an object's place and its box, not its angle.

**Where it could run:** on the computer that has the camera, if its NVIDIA card is large enough. Then no picture leaves it, and nothing changes in
privacy.md. On a farm instead, live pictures would travel: that needs a new line there and the owner's yes.

## Metric6D on a rendered film (2026-12-30, 15:45 to 15:49, PRO 6000)

A film made in Blender, 5 s, 1280 × 720, 30 pictures a second, so the true position is known in each picture (`docs/spike/runs/tracking/`). The object stands still, turns, is thrown about, then a "hand" passes in front.
Two objects: a plain grey one of 80 mm, like a print, and a bottle of 212 mm with its label. No depth, one camera. The start is given 15° and 8 % wrong, as when a person places the guide by hand.

| In the middle (at worst) | Plain grey object | Bottle |
|---|---|---|
| Standing still | 0.7 mm, 0.2° | 0.7 mm, 1.9° |
| Turned, 110° a second | 1.3 mm, 1.1° | 1.4 mm, 1.2° |
| Thrown about, 420° a second | 6.9 mm, 2.3° (21 mm, 9°) | 2.4 mm, 2.1° (6 mm, 6°) |
| Behind the hand | 0.8 mm, 1.2° | 1.2 mm, 1.6° |

- **150 pictures of 150 kept,** both times. 29 to 40 pictures a second while Blender was drawing on the same card; 2.1 GB of it. A laptop's NVIDIA card has that.
- **A bad start doesn't matter:** 30° and 45° wrong give the same result, found in 1.5 to 2 s.
- The slips when it is thrown come at least in part from the smoothing, which follows late.

![The plain object followed](../reports/assets/2026-12-30/tracking-plain.webp)

**What a real film will add, and this one doesn't have:** a camera's noise and blur of movement, a lens that bends the lines, an angle of view known only roughly, a print that differs from its file, a hand that holds the object. The hand
here is an egg. Taken out of the picture and brought back wasn't tried: finding it again by itself needs SAM 3, whose terms are the owner's to accept, or a hand that places the guide again.

**The install needed two corrections,** both for `nvdiffrast`, which is compiled on the spot: the compiler's parts in one version (`nvidia-cuda-nvcc`, `nvidia-nvvm`, `nvidia-cuda-crt`, all PyTorch's), and
links named `lib/libcudart.so` and `lib64` in that compiler's folder.

## What to bring back from work (15 minutes)

1. **The 3D files** of two or three printed objects (STL or OBJ), and their size in millimetres measured with a ruler (one length each).
2. **A recording for each**, 20 to 30 seconds, the ZED plugged in as a simple camera (the Windows *Camera* app is enough), 720p or more:
   - the object alone on a table for 3 seconds;
   - then turned slowly in the hand, all sides;
   - then moved fast, half hidden by the other hand, taken out of the picture and brought back.
   Another person's face isn't needed: frame the table and the hands.
3. **Which model it is**, *ZED 2* or *ZED 2i* (written under it), and the size chosen in the *Camera* app: they give the angle of view.
4. Best: one object with a texture or colours, one plain. A plain, symmetrical object (a cylinder, a sphere) can't be told from its own turn.

A folder of these files is enough: the first test needs no camera here.

## Then

The same scripts, on the recordings from work. *Done when:* the drawn outline stays on the object through the recording, and we know how
many pictures a second, how much memory, and how long it takes to find the object again after it leaves the picture.
