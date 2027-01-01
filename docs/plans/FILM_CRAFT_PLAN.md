# FILM_CRAFT_PLAN: films that look made by a motion designer

**Status: asked by the owner, 2026-12-31 (01:50):** *"ok in lol motion we should be able to anotate each shot. But we are far from what projects like ffframes showcase. We need a better harness, a better thinking and a better visual outcoume
(probably with shaders) something more polished and we need to be aware of the 12 principles of ani"* (cut there; read as *animation*). First version, written the same night, before anything is built. It follows
[LOL_MOTION_PLAN](LOL_MOTION_PLAN.md), whose steps go on. Nothing of it is in client v0.2.37.

## What separates the two

Three films of [fframes](https://fframes.studio) (*Made of Motion*, *Shader Mode*, *Ripple*) and two that LOL Motion's agent made (*Sa première journée*, *Expo Design*), looked at picture by picture on 2026-12-31:

| | fframes | Ours today |
|---|---|---|
| **Matter and light** | chrome, glass, thermal colour, embossed paper, ink that spreads: shaders on the graphics card | flat shapes, a shadow, a paper grain |
| **From one shot to the next** | the heart becomes the next shot's subject, a stroke of ink leads the eye across the cut | a passage laid over the cut (torn paper, a wipe), the same one all along |
| **Contrast** | a light shot, then a black one; a tiny line of text, then a face that fills half the picture | the same distance, the same ground |
| **Composition** | changes with each shot | nearly always the title at the top left and one subject on its right |
| **Letters** | two or three chosen typefaces, small and exact | the computer's own bold letters, large |
| **Sound** | cut on the music | none |

Two things to keep in mind:

- **We taught the sameness.** The *motion* skill's one example puts the title at `x: 110, y: 80` and its section 5 says it again. The model does what it reads.
- **Those films are not made from one sentence.** *Made of Motion* adapts an existing film (its README says so), with artwork, typefaces and shaders of its own. fframes gives an agent good rules
  ([its skill](https://github.com/dmtrKovalenko/fframes/blob/main/skills/fframes-video/SKILL.md), MIT: plan first, sound first, *no slop*), and large models follow them. Ours is a 35-billion model on the school's farm: **what it must know by heart has to be in the
  library, not in its instructions.** Step 1b of LOL_MOTION_PLAN showed it: the films got better when the drawing moved into the library.

## Step 1. Annotate each shot

**Built 2026-12-31**, for the client after v0.2.37 (the owner's yes to its privacy sentence, 12:23). As written below, with three precisions: the film stops at the press and steps one picture at a time with the arrows; a note that was followed becomes one more
line of the shot's `changes`, and its picture is deleted then; the marked pictures are not in the film's history. Harness `k51-k`. How it works: [client.md](../context/client.md), LOL Motion.

Size **M**. Asked in so many words, so it comes first. LOL Vibe's Preview has the tool already (`projects/annotate.mjs`: a frame, an arrow, a circle, a free line, a comment); LOL Motion uses it on the film.

- **Annotate** stops the film where it is. The person draws on the picture and writes what to change. The note belongs to **that shot, at that moment**: *Shot 2, at 1.4 s: the door is too small.*
- Several notes on several shots, then **one press**, *Correct these shots*. Each note shows on its shot's line in the list, with its small picture, and can be taken back.
- The agent gets the marked picture, the moment and the words, for those shots only; the other files are put back if it moves them, as with *Redo*.
- **The notes stay with the film,** in its folder. The look (the farm's model that checks the film) reads them after the shot's sentence, so that it never asks for what a person has just had changed.
- A shot made by ComfyQ or Blender, or a film brought by somebody, has no drawing to correct: for ComfyQ the note becomes part of what the next picture is told; for Blender it goes to the agent with its program; for a brought film the button says so.
- *Privacy:* the same road as *Annotate* today (a marked picture goes to the farm's model when the person presses), but [privacy.md](../context/privacy.md) names LOL Vibe only. It has a line of its own since the owner's yes (2026-12-31, 12:23).
- *Done when:* on a film of five shots, three notes on two shots come back corrected in one press, and the three other shots are the same files as before.

## Step 2. The ceiling, before anything is promised

Size **S**. One film of 15 to 20 seconds written by the session (not by the farm's model) with the first new words of the library, in a scratch folder. **If this one is not near fframes, no instruction will bring the farm's model there.** The owner sees it beside today's film
of the same sentence, and says whether that is the direction. *Done when:* the owner has seen it.

**Made 2026-12-31, 02:01 to 02:14; the owner's eye is awaited** ([the page, with the films](../reports/2026-12-31-0228-a-test-film-with-matter-and-light.html)). One WebGL2 program draws lists of simple forms (balls, boxes, tubes, rings, discs, cones, solid letters) that melt into one another, in a studio of soft lights; the
moment `t` alone decides each picture; `lol-motion.mjs` is unchanged. Five shots, 18.1 s, one thing that leads from the first to the last. The picture changes by 6.2 (today's film 3.8; *Shader Mode* 4.6, *Made of Motion* 8.1). 13 to 21 ms a picture at 1920 x 1080 on the RTX PRO 6000, the .mp4 in 24.4 s with 8 sub-moments of blur;
on a processor alone 270 to 510 ms at a quarter of the size. **Not measured on a Mac's graphics chip.**

**Then the farm's own model** (Qwen4-35B-A3B, thinking, no picture shown to it) wrote three films from a 6 KB page and one sentence of the eight: all three play at the first try (136 to 156 s, 32,000 to 37,000 tokens each, three at once). The matter and the light come with the library. What is wrong is the filming: an opening nearly black,
a word cut by the edge or hidden, a print stretched, dark on dark, letters mirrored in the floor, a wind turbine nobody recognises, an end that does not live. So the order of what follows: **first what code can settle** (the camera frames what must be read, a print keeps its proportions, no mirror unless asked; then the checks sent back:
darkness, cut or hidden words, contrast), **then the storyboard** (step 4).

**A second page, 2026-12-31, 05:44** ([five films by the farm's model, with sound](../reports/2026-12-31-0544-five-films-by-the-farms-model.html)): the same model and the same sentences, after step 3's first part. The program finds no fault left in the eight, four at the first try, the others in two or three (its verdict, not the eye's: two of the eight are weak); the middle of
the eight is 1 min 9 s and 28,000 tokens. The picture of the design show changes by 5.0 (3.0 at 02:20, 3.8 for LOL Motion's film of today). The weakest are the bread (bowl and dough melt into one shape) and the credits of the Atelier (a word on the floor nobody could read, corrected since). These were asked directly on a bench. **In LOL Motion itself** (06:06, the real client and its agent): three films, one press each, 138, 180 and 182 s with their corrections, no fault found; the bread was weak: a fire shut inside its oven, water as white as flour. Both corrected at 06:18, and the same sentence gave a better film (210 s). Next: a bowl with a hollow (`cut` is there, the model does not use it), a picture left empty by a passage, a caption too small.

**On a Mac, 2026-12-31, 06:15** (`shell/test/gpu-probe.cjs`, a fixed scene as heavy as a film's picture, on GitHub's Mac: *Apple M1 (Virtual)*, through Metal): 229 ms at 960 x 540 and 876 ms at 1920 x 1080, against 2.2 and 6.5 ms on the RTX PRO 6000: 135 times longer. A real M1 should do better than a virtual one, by how much is not known. **The gate, as it stands since 2026-12-31, 10:35:** the owner's yes to the films; the picture that makes itself smaller while the film plays, when the computer can't keep up (it is in the library); then the owner's own M1 as the measure. (At 06:15 this said: not on `main` before it is lighter and measured again on GitHub's Mac. It is lighter; GitHub's Mac is virtual and says nothing sure of a real one.) **Still not measured on a real Mac.**

**A first step, 2026-12-31, 06:50** (on `film-matter`): each ray now measures only the forms it can meet, and glass is crossed once for its three colours instead of three times. Two films of the bench, sixteen pictures each, drawn by both libraries at four times the points (so that the card's own work counts): the middle picture 32.2 to 18.6 ms and 32.5 to 17.5, the heaviest 88 to 32 and 53 to 22. Five films were compared, sixteen pictures each: in four, at most 0.2 % of the points change; in the water's, up to 2 %, because a false shadow is gone: the distance to a ball pressed very flat is wrong, and a tiny drop threw a wide shadow on the floor (seen, and proved by taking that drop out of the old drawing). The formula itself is still to correct. Next, in order: the same measure on GitHub's Mac with a real film's page, half-size shadows, a shader compiled for the kinds of form a film uses.

## Step 3. The craft, in the library

Size **L**, in small releases.

**The faults the eye found, corrected in the library, 2026-12-31 (07:36 to 10:26)** ([the same films, before and after](../reports/2026-12-31-1039-the-same-films-better-drawn.html), the DEVLOG's entry of that hour): what stands in glass is seen, what shines throws no shadow, round things are round, no empty picture, words clear of what hides them, no movement run backwards. The twelve frozen films: no fault the program finds, no empty picture. The heaviest picture costs the card more in 5 films of sixteen, by half for the light bulb (34.8 to 50.5 ms at 3840 x 2160). **Left:** a film made inside LOL Motion with this library and the farm's model, an Apple chip, a class; a glass behind a glass; words too small or too pale are not said; a person who sits on a chair turned the other way (the model gave the person `face: -1` and not the chair) is not said either.

**Built on the branch `film-matter`, 2026-12-31 (02:30 to 05:14), not on `main`:** the style *Matter and light* (`lol-matter.mjs`, `lol-stage.mjs`, `lol-figures.mjs`, the skill `motion-matter`). It goes to `main` after the owner's yes (the gate is written in step 2).
- **The camera places itself.** The model says what a shot shows, how near and from which side; the program finds the place from which every word can be read, holds the thing close first, then makes room for its word.
- **Known things are figures:** a person (who walks, points, thinks), a school, a robot, a tree, a lamp, a laptop and others, given by their name; any other thing is drawn by the model in a few paths, and the program gives it its volume.
- **People are simple** (the owner, 2026-12-31, 12:23: *"the characters are bad though they should be simpler"*; built 13:05): a ball with a cap of hair, one turned body, plain legs, no face; the hair goes lower behind, so one sees where they look; seated, they bring their own seat. In this style only: the flat styles keep their person.
- **The principles are in the verbs:** `fall`, `squash`, `spring`, `wind` (anticipation), `breathe`, `melt` (one thing becomes the next), and how a shot leaves.
- **What goes back to the model, in a sentence:** a thing too small, a word hidden or without the time to be read, a nearly black picture, feet in the ground, a shot that does not say how it leaves.
- **Costs, on the RTX PRO 6000:** 7 to 15 ms a picture at 1920 x 1080 (the middle; 20 ms at worst), 50 to 130 ms for the relief of a figure, once each.
- **A word too small or too pale: closed, no check needed** (2026-12-31). In 45 films written by the farm's model, 247 words: the smallest has capitals of 64 pixels on a picture of 1080 (the line at the bottom has 36), and the palest six, drawn, have a contrast of 4.3 or more and are read at once.
- **Left in it:** the rule that keeps two things of different matter from melting together.

### Movement: the twelve principles, by construction

The model chooses a verb (*arrive, leave, jump, land, hit, turn, look, hesitate*); the principle is inside it.

| Principle | Who carries it |
|---|---|
| Squash and stretch, anticipation, follow through and overlapping action, slow in and slow out, arcs, secondary action | **the verbs**: a jump crouches first, stretches, lands and settles; the volume stays the same; hair and hands arrive a little later than the body; a path is a curve |
| Staging, timing, exaggeration, appeal | **the storyboard** (step 4): one thing to see at a time, how long, how strong, seen from where |
| Solid drawing, straight ahead or pose to pose | **the subjects and the styles**; a shot is written from its key poses |

No source we found gives a figure for the twelve principles themselves. The nearest are the rules of interface motion: an arrival under 0.8 s, a departure in three quarters of it, a cascade under 0.5 s in all, a pause of 0.3 to 0.75 s between a big action and its result (HyperFrames), and the curves of Material and Carbon. We start from
those and correct them by eye.

What code can check, it checks and says to the agent: a movement at constant speed, a thing that starts or stops dead, everything that arrives at the same instant, a picture where nothing lives. (2027-01-01: *the same instant* and *a thing that jumps* were measured on 88 films and are not built, no remark was of use: [RESULTS.md](../spike/RESULTS.md) ▸ *What comes at the same instant*.)

### Matter and light, by shaders

One WebGL2 context for the whole film, after the 2D drawing. A few named words that take the film's palette, never a shader to write:

- **Matters** for a shape, a subject or a title: chrome, glass, embossed paper, ink, thermal, gold leaf, halftone, liquid colour.
- **Light** over the whole picture: a side light on the paper's relief, a glow, a vignette, depth of field, a real shutter blur.
- **Passages:** ink that spreads, a ripple from a point, heat, a light leak, and *the thing that becomes the next shot*.
- Free GLSL stays possible for a person who asks (the `shader-art` skill), and is not the way by default.

Rules: every picture comes from the moment `t` alone, in any order; without a graphics card the film plays with the plain drawing and says so; the grain never hides a still shot from the check; the time to make the .mp4 is measured for each word (the neon style already takes 150 s
for a film of 12 to 21 s); whatever is adapted keeps its licence.

### The place

**Built on the branch, 2026-12-31, 14:01** (the owner, 12:23: *"we can still go further"*). What was still poor was the empty room round each thing: a bare cream or black studio, the same in every shot. The library now builds a place from the film's own colours, inside the ground's own formula: the light of a window by day or by moonlight, a large disc or an arch behind the thing, a colour on the walls, a little dust in the light.
It changes at each shot, never the same twice running. The words on the wall rise letter by letter. No film's text changes, and a shot may ask with `set: 'window' | 'disc' | 'arch' | 'plain'`. A word is as easy to read on the shape as on the bare wall: the shape's colour moves away from the ink until it is (a unit check). **Not measured yet:** what it costs on a graphics card, and on a Mac.

### Letters

Two or three real typefaces (the owner, 2026-12-31, 12:23: yes, shown first). **Built on the branch, 2026-12-31, 13:05, with the recommended ones, while the owner looks at them** ([the page](../reports/2026-12-31-1252-simpler-characters-and-letters-for-the-films.html)): Bricolage Grotesque for most films, Fraunces for a tale, Syne for one or two big words, 0.9 MB in all, SIL Open Font License 1.1, the files unchanged. `film.json` names one in `"letters"`; a film is then the same on every computer. A person changes it with the menu **Letters**, beside the colours. Solid letters are set wider apart: they grew into each other.

**Fifteen since 2026-12-31** (the owner, 14:40: *"we probably need more openfonts - 3 choices for each family of fonts is good"*), by the five kinds Google Fonts sorts letters into: plain (Bricolage Grotesque, Outfit, Archivo), with serifs (Fraunces, Instrument Serif, Young Serif), for one or two big words (Syne, Unbounded, Anton), by hand (Caveat Brush, Gochi Hand, Patrick Hand), typed (Courier Prime, Space Mono, JetBrains Mono). All under the SIL Open Font License 1.1, unchanged, with every French letter, 3.7 MB in all. The menu works in **every** style, and its first entry gives a style its own letters back.

**Simple people in every style** (the same answer): the detailed person, with a face and shoes, is gone from the library; the seven flat styles draw the simple one. A film made before shows them the next time it is opened; its saved `.mp4` does not change.

## Step 4. Think the film out before drawing it

Size **M**. **Tried on 2026-12-31 and set aside: with our model it costs twice as much and gives worse films.** The eight sentences, written at once or from a storyboard that a program checks (three tries for the storyboard, three for the film):

| | At once | Storyboard first |
|---|---|---|
| Films in which the program finds no fault | 8 of 8 | 4 of 8 |
| Right at the first try | 4 | 2 |
| Time, the middle of the eight | 1 min 9 s | 2 min 13 s |
| Tokens, the middle of the eight | 28,000 | 60,000 |

One run of each, one storyboard's form, one model (Qwen4-35B-A3B, thinking), asked directly on the bench and not through LOL Motion's agent. The reason, as far as we can see: it already plans the film while it thinks (45,000 to 91,000 letters of thought), so a list written before is a second plan to obey, and the film gets stiffer. What stays: the first section of the skill asks for the one idea, the thing
that leads and what each shot hands to the next, **inside its thinking**, and the film's own comment keeps it. A storyboard could still be worth it for a film longer than 20 seconds: not tried. What follows is the plan as it was.

**This is where the measured gain is** in the literature. [Code2Video](https://arxiv.org/html/2510.01174v1) (a model that writes teaching films as code, GPT-4.1) took its parts away one by one: without the plan made before the code, the look of the films fell from 79.0 to 38.1 points of 100; without the critic that looks
at the pictures, from 79.0 to 72.5. Another subject and a larger model than ours, so it says where to look first, not what we will get. Today one message asks for the list and every shot at once. Instead:

1. **A storyboard**, by the farm's model thinking, with no code: the one idea, what the viewer should feel and when, what travels from shot to shot; then for each shot its distance (far, near, a detail), its ground (light or dark), the one movement to look at, its first and last picture, and what it hands to
   the next. **How a shot ends decides how the next one begins:** the same way across the picture, the same speed, cut while it moves (a rule of [HyperFrames' skills](https://github.com/heygen-com/hyperframes), Apache-2.0). The person sees it as the list, and can change it before anything is drawn.
2. **Code reads the storyboard** and gives it back when two neighbours have the same distance, the same side and the same ground, or when a text can't be read in its time.
3. **Then each shot is written,** with only what it needs: its own line and its two neighbours'.
4. The motion skill is written again around choosing, with several compositions in place of one, and stays at about 10 KB.

**The look stays what it is:** it finds what is wrong. It isn't asked what would be prettier: when it was let free, three remarks in four were wrong.

## Step 5. Sound

Music, and cuts on its beat: LOL_MOTION_PLAN step 9. fframes' films owe it a lot.

**A trial, 2026-12-31, in a scratch folder only:** a sound computed from the film itself, with no file and so no licence. The tempo (92 to 128 beats a minute) whose beats fall nearest the cuts, a chord for each shot, a note for each word, a hit when a thing lands, a breath of air at each cut. Two to three seconds of work for 12 to 20 seconds of film. Of five films,
three have every cut on a beat, and two miss one by 0.08 s at most. Measured (RMS -17 to -19 dB, no click, a quarter of the energy under 120 Hz), never heard by whoever built it. **The owner, 2026-12-31 12:23: *"No sound."* The films stay silent, and this step is closed.** The other way is ComfyQ's music cards, which a film can already use as a file. Not built into LlmOnLan before the owner's answer.

## How we'll know

- Eight French sentences, fixed before the first line of code, the same for every try. The baseline is LOL Motion as released in v0.2.37, not older films.
- One change at a time. The two films side by side, without saying which is which.
- **The owner's eye decides.** The model's own opinion of a film is written down, never used as the score.
- What each step costs: seconds and tokens for a film, and the .mp4's time, on a Mac too. A class of 30 shares one farm: a film that thinks four times longer has to be worth it.

## The owner's answers (2026-12-31, 12:23)

- **The direction: yes, and further.** *"Yes this is the direction but we can still go further, the characters are bad though they should be simpler."* So the next work on the library is the **characters**: fewer parts, one clear outline, no face that tries to be a face. Shown beside today's before it goes in.
- **The style goes into LOL Motion** beside the others, once a MacBook plays it.
- **No sound.** Read as: the films stay silent, the computed sound included.
- **Typefaces: yes,** two or three with a free licence, their licence beside them. Names, sizes and samples are shown to the owner first.
- **The notes on a film's shots: yes,** with their sentence.
- **New: *"we should be able to use tools from appcraft or even blender from this lol motion tab"*.** A plan of its own: [MOTION_APPS_PLAN](MOTION_APPS_PLAN.md).
- **14:40, on the pages shown:** the people are the simple ones, with legs (A), in every style; three typefaces for each kind of letters. Both built the same afternoon, on the branch.
