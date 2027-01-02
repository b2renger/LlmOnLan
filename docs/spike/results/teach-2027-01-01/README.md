# A printed tag, a picture to follow, and naming by example: the measures of 1 and 2 January 2027

[TEACH_A_MODEL_PLAN](../../../plans/TEACH_A_MODEL_PLAN.md), steps 0, 1, 2, and the measure of step 3. **All on drawn films and pictures, on the processor: no camera was opened.** The scripts are in
[docs/spike/runs/teach](../../runs/teach/); the films (207 MB each) are not in the repository, a seed draws the same ones again.

## How it was judged

- **Films** (`film.mjs`): 1280 by 720, 30 a second, 5 seconds, 150 pictures each, a true place and angle for everything in each picture. What a camera adds was added: grain, softness, the blur of a move (1/60 s), a lens that bends the lines
  (-0.1, 0.02), a wall with book spines, printed pages and notes behind. Seed 1 was for tuning. **The rules were written at the top of `score.mjs` before the films of seed 2 were drawn, and the reader (`shell/renderer/chat/sandbox/eye.js`) was not changed
  after.** It is told the camera's true angle of view, never the lens's bend.
- A tag is 5 cm wide. It counts where it is whole and closer than 1 m, the blurred pictures too. *The middle* is the middle half of the picture, both ways. *Right* is its place within 2 cm **and** its whole angle within 5°. A *flip* is the mirrored
  answer, more than 10° off.
- A poster counts where its four corners are in the picture, up to a tilt of 50°. *Right* is the four corners within 5 points of a picture 640 wide.

## Against the plan's bars

| | Bar | Measured (seed 2) | |
|---|---|---|---|
| Tag read, whole, under 1 m | 95 of 100 | **97.7** of 1,556 | met |
| Tag in the middle: its place within 2 cm | no share given | **all** of 1,085 (95 of 100 within 0.8 cm), the camera's angle of view being known: the app believes 65° until a person measures it | met |
| Tag in the middle: its whole angle within 5° | no share given; 95 if read like the first line | **93.1** of 1,085 | **missed** |
| Wrong way round | less than 1 in 100 | **0.46** | met |
| A tag found that is not there | never | **0** in 3,150 pictures | met |
| Busy poster found and right, to 50° | 90 of 100 | found 98.3, right **97.9** of 573 | met |
| The empty poster | refused before a camera opens | its own trial says 0: refused | met |
| Another poster taken for yours | never | **0** in 3,150 pictures, for each of the two posters given | met |
| Asked of the network, in the app's own closed page | nothing | nothing | met |

**The line that is missed.** Three more draws of the same tag films, the reader unchanged (seeds 3, 4 and 5), gave 97.9, 94.7 and 93.7: over the four, **94.8 of 4,326**, flips 0.39 in 100, nothing false. The first number stays the score; these say how much it moves.
By how the tag is held, over the four:

| The tag leans from the camera by | 0 to 5° | 5 to 10° | 10 to 15° | 15 to 20° | 20 to 30° | 30° and more |
|---|---|---|---|---|---|---|
| Angle within 5° | 70 % | 88 % | 94 % | 98.5 % | 99.8 % | 100 % |

- **What is off is the nod and the swing, never the turn:** the turn in the picture is right within 0.4° in 95 pictures of 100, 1.3° at worst.
- **Why: the lens's bend, which the reader is not told.** With the tag's true corners, and the bend not known, 95.3 % would be the best of seed 2; with the corners it found and the bend known, 99.5 %. A tag that faces the camera changes its shape by less than half a
  point when it leans by 5°: the lens does as much.
- Tried on the written-down corners, and left out: a tilt made smaller when it is near to nothing (94.4 at best on seed 2, and worse on seed 1).

### Film by film

| Seed 2 | Read % | Over 1 m | Under a hand | Place, cm (half, 95 of 100) | Angle, degrees | Right % | Flips |
|---|---|---|---|---|---|---|---|
| turned | 100 | | | 0.11, 0.34 | 0.4, 3.2 | 97.3 | 0 |
| 30 cm to 1.5 m | 100 | 91.0 of 67 | | 0.15, 0.48 | 0.3, 1.4 | 100 | 0 |
| seen straight on | 100 | | | 0.10, 0.26 | 2.7, 7.7 | 80.7 | 0 |
| moved fast, half a metre a second | 86.0 | | | 0.73, 1.40 | 1.9, 8.4 | 72.1 | 4 |
| half hidden by a hand | 100 | | 88.9 of 27 | 0.03, 0.07 | 0.2, 0.5 | 100 | 0 |
| at the edges of the picture | 90.0 | | | | | | 0 |
| four on a table | 100 | | | 0.37, 0.69 | 0.5, 1.2 | 100 | 0 |
| dim light, more grain | 100 | | | 0.13, 0.29 | 0.4, 3.7 | 96.0 | 1 |

| Seed 2, looked for at 640 wide | Found % | Right % | Over 50° | Under a hand | Corners, points of 640 (half, 95 of 100) |
|---|---|---|---|---|---|
| busy poster, turned | 100 | 100 | 100 of 56 | | 0.55, 0.96 |
| in the hand | 98.7 | 98.0 | | | 0.50, 0.92 |
| half hidden | 100 of 29 | 100 | | 94.2 of 121 | 0.92, 2.92 |
| far (small in the picture) | 100 | 100 | | | 0.28, 0.77 |
| moved fast | 94.7 | 94.0 | | | 0.75, 2.95 |
| letters only, turned | 100 | 100 | 100 of 56 | | 0.66, 1.13 |
| letters only, in the hand | 100 | 100 | | | 0.65, 0.98 |

**Pictures refused, by their own trial** (the file is bent and darkened, then looked for, before any camera): the empty poster, stripes and a grid 0 (a picture that repeats itself has no one place); one word in the middle 0.63, a hand drawn large 0.75,
a page of text 0.5 (*weak*); busy, its twin, another, letters, a shelf, a QR code: 1. These are the numbers of the first trial: what *good* was worth is below.

**With the small copy the box keeps** (since the corrections of 2 January: 640 points at most, a JPEG; 7 to 103 KB for the thirteen drawn pictures). The posters above were given whole. The same films of seed 2, looked at a second time with the copies, the reader
unchanged: busy found 98.1 and right **98.1** of 573 (moved fast 93.3, in the hand 99.3, under a hand 94.2 of 121, the others 100), letters only **100** of 237, **0** false in 3,150 pictures for each. The empty poster, stripes and a grid are still
refused.

**What *good* and *weak* are worth** (2 January, from 03:40). With its small copy, the hand drawn large became *good*. Films of it, and of the page of text, were drawn then: **0 of 244** and **0 of 237**. The trial showed the picture on a bare grey ground. The finder keeps the 900
strongest details of what it sees: on a bare ground all are the picture's, in front of the drawn shelves 20 to 73 were the hand's and about ten the page's. The trial now has a second part, in front of 400 things of every size and grey, and what is lost there is *weak*. The reader
is unchanged, and so is what is refused.

The second part was chosen on the thirteen pictures above. Then, the rule written first, twelve fresh ones were drawn (`art.mjs <folder> fresh`), and their films of seed 3, looked at once. The bar: nothing called *good* is right in fewer than 80 of 100.

| Right, of about 240 each, to 50° | First trial | Now |
|---|---|---|
| A big title 99.6, a collage 100, large letters 100 | good | **good** |
| An article with a picture 54.2, a map 0.8, a pale poster 0, a dense texture 0 | **good** | weak |
| A logo of three equal sides 73.8 (and put in a wrong place 6 times) | **good** | weak |
| A portrait in lines 0, a form 0 | weak | weak |
| A sunset 5, a diagram 0 | refused | refused |

Both trials are of the small copies, which are what the box judges. The first one called eight of the twelve *good*, and five of those are not followed.

With the old ones that are *good* and have a film (busy 98.1, letters 100, a QR code 100, a square of random cells 100), seven pictures called *good* are all followed. Of those that are followed, one is only called *weak*: the word in the middle, 94.3.

**Long and thin pictures.** Five full drawings, standing and lying, cut into strips longer and longer. At four times as long as wide their trial is 0.5 to 0.88, at five 0 to 0.75, at five and a half 0 to 0.38, at six one of the ten has 0.5 and the others less, at seven all
have 0. That is not *too empty*, which is what the box said of them: above five times it now refuses them with a sentence of their own.

**How long a look takes**, in the app's closed page, on the processor, this computer busy with other work (`k81-follow-real`): tags, 1280 wide: ready in 0.3 s, a look 25 to 28 ms, slow ones 29 to 40. A poster, 640 wide: ready in 1.2 to 1.5 s (1.9 s where the first trial took 1.1, since there are two), a look 15 ms while it
follows it, 77 ms while it searches. OpenCV's memory stayed at 128 MB over 2,400 looks for tags and 2,400 for a poster.

## Step 3: how many pictures to teach a name

![The ten things taught and the five never taught](../../../reports/assets/2027-01-02/tags-things.webp)

Ten drawn things, two white cups and two grey prints among them, and five never taught. Two sets (`things.mjs`), other angles, places and lights. **Google's small comparer** (MobileNet V3 Small, 4 MB, in the engine the *Watch* box has): the name of the
nearest taught picture; *sure* when it is near enough and nearer than the second name by a margin, both chosen on set 1 for 2 wrong in 100 at most, then left (`recognise.mjs`). 5 ms a picture on the processor.

| Set 2: pictures taught a name | Right, if it must answer | Says it is sure | Wrong when sure | Sure of a thing never taught |
|---|---|---|---|---|
| 1 | 89.1 % | 33 % | 2.0 % | 0.2 % |
| 3 | 95.0 % | 63 % | 1.8 % | 1.8 % |
| **5** | **95.9 %** | **68 %** | **1.6 %** | **1.7 %** |
| 10 | 97.5 % | 83 % | 2.6 % | 4.3 % |
| 20 | 98.7 % | 89 % | 3.6 % | 6.7 % |

**Five pictures a name are enough.** More are right more often, and wrong more often when sure: the margin chosen on set 1 was too kind there. Nearly all its errors are between the two white cups and the two grey prints. Where it was taught, it is sure 87 % of
the time with five pictures; at another table, in another light, 50 %, and then never wrong.

**Qwen4, shown the same pictures in the question** (spark-59f9, 2027-01-02 from 00:33 to 00:37, no thinking, `ask-model.mjs`): 60 new pictures of the ten things, 30 of things never taught.

| Examples a name | Right | Says it is sure | Wrong when sure | Never taught: says *none* | Never taught: sure of a name | An answer |
|---|---|---|---|---|---|---|
| 1 | 54 of 60 | 44 | 0 | 24 of 30 | 0 | 1.3 s |
| **3** | **60 of 60** | 56 | 0 | 27 of 30 | 0 | 1.4 s |
| 5 | 59 of 60 | 56 | 0 | 25 of 30 | 0 | 1.9 s |

Better, and 300 times slower: one answer a second and a half, asked of the farm, against the comparer's 5 ms on the computer itself. Sixty pictures are few: none wrong in 56 can still be 5 in 100.

## Not known

No real camera, no MacBook M1, no phone screen, no real paper (shiny, folded, curled). The films have no rolling shutter, no focus that hunts, no compression of the picture, no colours that move by themselves. A real lens may bend more, or less, than the one
drawn. The drawn things are cleaner than real ones: the numbers of step 3 compare ways with each other, and say little about a cluttered desk.

## The files

- `opencv-4.14.0.js`, as https://docs.opencv.org/4.14.0/opencv.js gives it: 11,059,007 bytes, sha256 `840050731ee0e3d8783f85226dae3e66a42ad8698d270b87072b6acdf69c2aca`. **Not published by us: that waits for the owner's yes.** What must go with it: [NOTICE-opencv-4.14.0.txt](NOTICE-opencv-4.14.0.txt).
- `mobilenet_v3_small.tflite` (litert-community/MediaPipe-ImageEmbedder-MobileNet-V3-Small): 4,117,670 bytes, sha256 `bbbb4c51a55a53905af1daec995ca1aae355046f8839bb8c9f5ce9271394bc40`, Apache 2.0. Only for this measure.
