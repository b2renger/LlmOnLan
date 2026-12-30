# Following an object in space: position and angle (2026-12-30)

The owner (13:56): *"Tracking an object 6DOF, lets go I have zed2 cams from stereolab, and I have a few objects printed with their 3D model
at work, no here though."* This note says what to use, and what to bring back from work. Read: Metric6D's README and licence, FoundationPose's
licence and demo program, Stereolabs' pages. The figures are their makers' own. **Nothing was run.**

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

One evening on the PRO 6000, the farm closed. *Done when:* the drawn outline stays on the object through the recording, and we know how
many pictures a second, how much memory, and how long it takes to find the object again after it leaves the picture.
