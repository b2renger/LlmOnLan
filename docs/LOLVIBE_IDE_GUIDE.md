# LOL Vibe's IDE — a guide

LOL Vibe can build small web projects with you: you ask in the chat, a **coding agent** writes the files, and you
see the result at once. The agent is **DeepSeek Harness** running on this computer, thinking with the **farm's
model**. Your project is a folder on this computer; nothing is kept on the farm.

*(For the people who build LlmOnLan: the design and the tests are in [IDE_PLAN.md](plans/IDE_PLAN.md).)*

---

## 1. Start

1. Open **LOL Vibe** (the topbar: Open WebUI · **LOL Vibe** · Computer) and a chat.
2. Press **Project** (beside *System prompt*, or **Ctrl+1**). A panel opens on the right; **Chat · Split · Panel**
   at its top set how much room it takes (**Ctrl+\\** goes round them), and its left edge drags.
3. The first time, press **Install the coding agent (about 120 MB)**: it comes from GitHub, once, and stays installed.
4. Type a name and press **New project**. The chat is now tied to that project folder:
   `<your data folder>/LOL Studio Projects/<name>…`.

**Which model answers** (*since v0.2.28*): the chip at the top right of the chat names it, with the
farm's dot (green: ready; amber: full, busy or locked; grey: not answering). Click it for the farm's models by name (the
alias the farm gives them, `assistant`, in grey) and the farm's line: its engine, seats in use, GPU, the last reply's
speed. Open WebUI's own model picker shows the same name on a farm of farm-v0.0.63 or later.

The model: two models are proven with this agent on its five real tasks: **Qwen3.6** (the farm's vLLM default; 11 of 15
on 2026-10-23) and **Gemma 4 26B** (12 of 15 on vLLM 0.33.0, 2026-11-06; on Ollama, where it is the farm's default, 14
of 15 on 2026-11-10 and 43 of 45 on 2026-11-22). The farm's **LOL Vibe** preset serves one of them where vLLM is set up.
A third since farm-v0.0.64 (2026-12-16): **Qwen4 35B-A3B**, 43 of 45 with the eight skills on Ollama
0.40.21 (2026-12-15), where Qwen3.6 passed 33 of 45 the day before; no vLLM release serves it yet, so today that means a
farm on Basalt (*Qwen4-35B-A3B-MXFP8 · Basalt*) or one whose Ollama default is `qwen4:35b-a3b`. Up to v0.2.30 the client
has no line for it, so a project on it reads *Nobody has tried …* and gets the farm's own reply room (32,768 tokens a
step on a 64k seat); since v0.2.31 the client calls it *good at editing code*, with 32,768 a step. It thinks
long before writing a whole page: a 32 KB page rewritten in one go took 3 to 8 minutes there, and 1 poster of 3 stopped
at *max-tokens* (2026-12-15).
A project chat starts on a model the client calls *good at editing code* when the farm serves one, the first in the
farm's list: Gemma 4 26B, **Qwen4** 35B-A3B (since v0.2.31), or **qwen3.8** or **nemotron** (each passed a single
edit test, 3 of 3, 2026-09-28). How the chosen model did on code edits
is the last line of the model chip's menu (click the model's name at the top right of the chat; *since v0.2.28*): Gemma
4 26B *is good at editing code*; Qwen3.6 was *tried on code: 3 of 5 tasks on 15 November (10–11 of 15 before). Ask for
one change at a time.* A model nobody measured reads *Nobody has tried … on code edits yet*: Flint among them (13 of 15
on vLLM 0.33.0, 2026-11-02), which the preset no longer offers since Gemma 4 26B took its place. Only a model that is
weak at edits is also said under the project's name: **gemma4** (12B) *is weak at editing code: it often runs out of
room before it finishes*.

## 2. Ask

Write what you want in the chat, like any message:

> Make index.html: a three.js page with a slowly rotating cube.

While it works, a line under your message says what it is doing now, with the seconds (*since
v0.2.28*): *Reading your message*, *Thinking*, *Editing `script.js`*, *round 2 of 8* in a loop, then *Checking the page*
after the reply; in a plain chat *Writing · about 312 tokens · about 41 a second*, and *Waiting for a seat* (amber) when
the farm is full. A chat whose reply is on its way has a small breathing dot in the list, so you can watch it from
another chat. The reply says what the agent did. **Thought for …** opens on its steps (*→ write index.html ✓*), and the
stats say how many steps and seconds it took. **Stop** stops it at once. Ask for changes the same way: *"add a speed slider in
a corner; change nothing else."* Keep each request small: one change at a time works best with local models.
**Regenerate** on a reply asks the agent again. The chat's *System prompt* and *Regenerate with…* make no
difference here (the agent has its own instructions), and a stopped reply has no **Continue**: ask again.

The agent works with **files**: it reads, searches, writes and edits them — **only inside the project folder**
(anything else it is refused, and it says so). It has no shell, runs no programs and has no web. After each file it
writes, LlmOnLan checks that its JavaScript parses (a script that does not parse makes a page do nothing at all, without
a word); if not, the agent is told the line and the error at once, and fixes it in the same reply.

### Pictures

**Drop or paste a picture in any LOL Vibe chat: it goes with your message**, and the model sees it with your words. Or
press **+** beside the message box ▸ **Add a picture to the message**. While a file is over the chat, a line says where it will go. The
picture shows as a small chip above the box (**×** takes it off), at most 4 with one message, and in the chat once sent.

To build a page like one you have, **put the picture in the project's code**: hold **Shift** as you drop it, press
**+** ▸ **Add a picture to the project's code**, or click a chip ▸ **Add to project's code instead**. A screenshot of a page, a Figma frame
exported as **PNG or SVG**, or a picture of a scene to rebuild with three.js.

- **Where it goes:** with your message, it is kept with the chat on this computer. Into the project's code, it goes
  into the project's **refs** folder, and the message box gets a sentence naming the file, like *"The picture is
  refs/image.jpg: read it with read_image."* Add what you want after it, e.g. *"make index.html look like this
  picture"*, and send. An **SVG** always goes to **refs** in a project chat: it is text, not a picture a model sees.
  In a chat with no project, Shift says a project is needed.
- **From a spreadsheet or a web page:** copy cells or a part of a page that hold pictures (a Google Sheet, an article)
  and paste: each picture inside the copy becomes a chip, and the text you copied with them stays in the message box.
  A picture that the copy holds only as a web address cannot be taken: the chat says to right-click it ▸ **Copy
  image** and paste again, or to save it and drop the file.
- **Other files:** a dropped PDF, Word or Excel file is not taken; the chat says what is. A text file (`.txt`, `.csv`,
  `.md`, `.json`, `.html`) put in the project's folder (**Open folder**) is read by the agent there.
- **The picture:** saved as a JPEG of at most 1536 pixels on its long side, without the camera's details (the same as
  a picture the Computer sends).
- **A model that sees pictures:** the farm says which ones do. With one that does not, the chat says so, naming the
  model behind the farm's name (*assistant: Qwen3.6 35B-A3B · NVFP4*, say), and keeps nothing; choose another in the
  model menu. On the school's farm, **Qwen3.6** did best on pages and scenes, and was
  the fastest, about 20 s a page; Qwen3.8 rebuilt pages but often ran out of room on a 3D scene (measured 2026-12-01).
- **A long chat:** a request carries the 4 newest pictures; older ones reach the model as the words *[a picture]*. In a
  project chat the agent sends every picture of its session again with each request: on the school's Qwen3.6 that
  works (5 measured); on Gemma 4 or Qwen3-Omni served by vLLM, a fifth picture in one session fails the reply, so
  start a new chat.
- **From Figma:** an SVG is text, so the agent reads its exact positions, colours and words, and any model can read
  it. In Figma's export settings, turn **Outline text** off, or the words arrive as shapes.

### Show what to change: Annotate

On the panel's **Preview**, press **Annotate**. Draw on the page (**Rectangle**, **Arrow**, **Circle** or **Draw**, in
red; **Undo**, **Clear**), write what to change (*"make this a button, and move this under the title"*), and press
**Send to the agent**. LlmOnLan takes a picture of the page with your marks, saves it in the project's
**refs/annotations** folder, and sends your words with a sentence naming it; the agent reads the picture and changes
the code. The marks stay until you clear them, so a next request can point at the same place. Like a pasted picture,
it needs a model that sees pictures.

### Plan first

To see what the agent will do before it does it, press **Plan first** beside the message box (it turns to *Plan first: on*, and
a line above the message box says what it does). It works in a chat bound to a project. In a chat with no project yet,
pressing it opens the **Project** panel to pick one or make one, and the chat plans first as soon as it is in it. A
**New chat** opened from a project's chat stays in that project, so *Plan first* is there before the first message
(a temporary chat, or a new chat from a plain one, starts plain).
For each message, the agent then reads the project and answers with a **plan**: the files it would make or change,
what each change does, and how to check it worked. It changes **nothing** while it plans (LlmOnLan refuses its writes,
and its steps say so: *planning: nothing is changed until the person approves the plan*). Under the plan:

- **Go ahead** sends *Carry out the plan above.*, with a line that quotes your first words so that the agent answers in your language, and the agent makes the changes, in one reply, like any other.
- **Change the plan** puts the cursor in the message box, whose hint then reads *Say what to change in the plan, then
  send it: the agent plans again.*: say what to change, and the agent plans again.

Good for a class: a student reads what will change before it changes, and catches a wrong direction early. The switch
is per chat (another chat of the same project has its own), off by default, and **off again when LlmOnLan closes**. A message while it is on is always planned,
even with **Keep going until done** on; with both on, **Go ahead** carries the plan out as a loop. With **Use the Computer**
on, the agent cannot use the Computer at all while it plans, not even to read a graph: it plans from the project's files. The two buttons show under the newest plan without
moving the pointer, **Go ahead** in the Send button's colour; an older plan shows neither (since v0.2.20).

### Keep going until done

For a bigger job, press **Keep going until done** beside the message box, next to **Plan first** (it turns to *…: on*;
in a project chat, with the Project panel open). Your next messages
then start a **loop**: the agent takes the job on as a goal and keeps working on it **round after round** — each round
a whole turn of its own — until it has checked in the files that the job is done, then marks it complete. It all
lands in **one reply**: its steps show *◎ Goal set*, *◎ Round 2 of 10*…, and *◎ Goal done*. A job that fits one turn is
simply done in one turn.

- **At most 10 rounds.** Past that it stops and says so; what it did is kept — send a message to go on.
- **Stop** ends the loop at once, like any reply.
- It also stops, and says why, when one of its replies was longer than the model may write at once, when it does not
  start its next round, or when it says it is **blocked** (with its reason). The files keep what it did.
- Each round is a full reply of the model on the farm, and a loop holds your farm seat until it ends.
- The switch is per project, off by default, and **off again when LlmOnLan closes**: a loop only ever runs because you
  asked for one. Best with **qwen3.8** (it checks its own work; nemotron did not, in our tests of 2026-09-29).

### Agents as web pages

Ask for a page that **thinks in steps** — *"make an agent page: a dice coach; I ask something about dice, it rolls and
adds with tools and shows each step"*, a quiz master, a tutor, a planner. The agent builds it with its **agent-page**
skill: the page's own JavaScript runs the loop with the farm's model, using the page's own tools (compute, draw, the
board, speech, a public API you named), and shows each step. It runs while the page is open, in the **Preview** or
with **Open in browser** on this computer.

- LlmOnLan gives the page what it needs — the loop library and the farm's address — **never the farm's password**: on a
  farm with one, the page asks you for it (kept for that page's session only).
- On the LAN share the page opens, but it cannot reach the farm by itself (the farm's address is given on this computer
  only).
- Each step is one generation on the farm, like any message.

### A page in front of a graph

*Since v0.2.33.* The **Computer** can be the back of a small app, and a page the front: *"I take a photo or choose one, and my graph "Caption my photo" writes
the caption under it"*.

1. In the Computer, open the graph and press **Publish**. Tick what goes in (a Text or an Image box nothing is wired into) and what comes out, give
   them names, turn **Published** on. The panel shows the line a page needs.
2. In LOL Vibe, in a project, turn **Use the Computer** on (the panel's **⋯** menu) and ask for the page, naming the graph. The agent finds its exact names and writes the page. Without
   that switch, copy the panel's line into your message. With it on you can also start from nothing: *"make a graph that takes a word and gives three poster ideas, run it to
   check, then a page where I write the word"*. The agent builds the graph, runs it and writes the page; then press **Publish** and turn **Published** on, changing nothing else.
3. In the **Preview**, press the page's button. The first time, LlmOnLan asks whether this page may run this graph: **Allow**, or **Cancel**. The Publish
   panel lists the pages you said yes to, each with **Take back**.

- The page shows the steps and can stop the run. One run at a time.
- Going to the Computer or to Open WebUI empties the Preview, and stops what its page was running. For a long graph, use **Open in browser**.
- For a photo, the page can ask for the camera: LlmOnLan opens its own window, and you take the picture or close it.
- On this computer only: a page shared on the LAN opens, but its graph does not run.
- Not possible yet: a sound or a document as a way in.

### Use the Computer

**Use the Computer** (in the panel's **⋯** menu) gives the agent the Computer's own tools as well as files: it can make a graph,
add and wire boxes, set them and run them, then read what they gave — for example *"On the Computer, build a graph
'Room monitor': a Text box with a temperature, a Code box that says 'too hot' above 26, a Preview; run it with 24 and
29"*. Its steps say what it did there (*→ Computer: add_box code ✓*), and the graph is in the Computer's library.

- **Devices stay yours:** a Send box, a USB board or a Home command box is a **dry run** until *you* arm the outputs;
  while they are armed the agent cannot change or run a graph at all. A linked home is different: once you allow home
  commands in Preferences, the agent can switch the devices you allowed itself, without the outputs being armed. What
  only a person chooses — a Fetch address, an Open data link, an Agent's hosts, a board, Listen, the devices a Home box
  reads and a Home command's device, action and details — the agent cannot set; it says it left it for you.
- It all stays on this computer (the Computer answers the agent on 127.0.0.1 only).
- Per project, off by default, off again when LlmOnLan closes. It combines with **Keep going until done** and
  **Schedule…** — a scheduled loop that checks something with a graph and reports.

### On a schedule

**Schedule…** in the panel's **⋯** menu opens a small form: **Every … minutes** (5 at the least) or **Every day at …**, and
the message the agent should get each time — for example *"Check the page still works and add today's date to
log.md"*. **Start**: the app then sends that message **by itself**, into **this chat** (marked ⏰), after the interval
or at the time, and again and again. Each run is an ordinary message, so the reply, **Stop**, your farm seat and **Keep
going until done** work as for one you typed.

- It runs **only while LlmOnLan is open**, and is **forgotten when LlmOnLan closes** — start it again after you reopen.
- While a reply is running, a run is **skipped** (never queued); the form counts runs sent and skipped.
- The runs go into the chat you started it from, even while you read another chat.
- **Stop the schedule** ends it.

## 3. The panel

| Tab | What it shows |
|---|---|
| **Preview** | the project's `index.html` (or the page, picture or sound you opened from **Files ▾**), live; it reloads after each reply. **Reload** redraws it. The size menu shows it at a screen's size: **Phone** 390 × 844, **Tablet** 820 × 1180, **Laptop** 1366 × 768, **Projector** 1280 × 720, **Desktop** 1920 × 1080, or **Custom**; **⟲** turns it. The page's layout and width are that screen's, shrunk to fit (the bar says how much); **Annotate** then names the size to the agent. Pixel density and touch are not: for those, **Open in browser**, then the browser's device mode (Chrome: F12, then Ctrl+Shift+M; Firefox: Ctrl+Shift+M). |
| **Code** | the file you picked in **Files ▾**. You can edit it: **Save** (or Ctrl+S). Tab indents, Enter keeps the indent. It follows the agent: after a reply (or **Go back**, or **Pull**) it shows the new text — unless you have unsaved edits, which it keeps. |
| **Changes** | what the agent's last reply changed: the old text and the new, edit by edit. |
| **History** | every reply that changed a file, and every Save, newest first. Pick one to see what it changed. **Go back to this version** makes the files what they were then — as a new step, so you can come back again. |

The panel's top line (*since v0.2.28*): the project's name and its **▾** (**Other project**: tie the
chat to another one), then three icons, **Open folder**, **Open in browser** (the page in your usual browser, on this
computer only) and **Share on the LAN** (below), and **⋯** for **Schedule…**, **Skills…** and **Use the Computer**. Each
icon says its name when you point at it. The tabs sit in one line, with **Files ▾** at its end: the project's files, to
open one in the Preview or the Code tab. **Reload**, **Annotate** and **⟲** are icons over the Preview. Under the
message box: **+** (a picture), **Plan first** and **Keep going until done**, the context ring, and Send (an arrow; a
square **Stop** while the agent works).

### A map of the project (graphify)

Ask: *"Use the graphify skill to make a knowledge graph of this project."* The agent reads the files and writes
`graphify-out/graph.json` (and a short `GRAPH_REPORT.md`): the files, functions and ideas of the project, and how
they connect. Pick `graphify-out/graph.json` in **Files ▾**: the **Preview** draws it — colours are groups, drag
the nodes, zoom with the wheel. (The skill is adapted from [graphify](https://github.com/Graphify-Labs/graphify);
here it needs no Python — the model does the reading. On a 5-file project qwen3.8 took about 90 seconds.) The same
file opens in the Computer's **Graph** box.

### Shaders (shader-art)

*Since v0.2.28.* Ask for an animated picture made by the graphics card: *"a page with an animated
sunset over the sea, as a shader"*, *"un fond animé en shader pour la page d'accueil"*, clouds, fire, sea, patterns.
The agent writes `index.html` with a small WebGL2 runner and the shader itself, nothing from the internet. Open it in
the **Preview**. The constants at the top of the shader (speed, colours, scale) are the ones to change. When the
shader does not compile, the page stays black and shows the error **in red**, with the line it points at: paste it to
the agent.
(The skill is adapted from [shader-skills](https://github.com/gokayfem/shader-skills), MIT.)

### 3D scenes (threejs)

*Since v0.2.29.* Ask for a scene in 3D: *"une scène 3D : un système solaire qu'on fait tourner à la
souris"*, *"a 3D room with a lamp and shadows"*, a model to turn, a small game. The agent writes `index.html` with
three.js. The first time the **Preview** opens it, LlmOnLan puts three.js (version r187) in the project, in
`vendor/three/`: it travels with the project when you share it on the LAN or push it to GitHub, and nothing comes from
the internet. Drag to turn the scene and use the wheel to zoom (the agent usually adds those controls). A model of your own (`.glb`) goes in the project's folder first.
Text in 3D and a few other three.js extras are not there: the agent builds the scene from simple shapes.
(The skill is adapted from three.js's own instructions for language models and from
[threejs-skills](https://github.com/CloudAI-X/threejs-skills), both MIT.)

### Sketches with p5.js

*Since v0.2.39.* Ask for a sketch with p5: *"un croquis p5.js : des cercles qui suivent la souris"*, *"a p5 sketch of rain, with a slider for the wind"*. p5.js (version 1.11) is put in the project, in
`vendor/p5/`, the first time the **Preview** opens the page, as three.js is: the sketch works without the internet, travels with the project, and is checked after each reply (*When the page has errors*, below).
p5.sound is not there, and no picture, font or sound comes with it: put your own files in the project first. A page that already loads p5 from the internet stays as it is; ask the agent to *"use the project's own p5"* to change it.

### A scene for a headset (webxr-quest)

*Not released yet.* Say *headset*, *Quest*, *VR* or *mixed reality*: *"une scène en réalité mixte pour le Quest 3, où une balle
va et vient devant moi et passe derrière les vrais meubles"*. The agent writes `index.html`: on a screen, a 3D scene to turn with
the mouse; in the browser of a Meta Quest headset, the same scene with a button to enter it, in your room or in a virtual one.

**With your hands.** LlmOnLan brings a finished scene: a stage designer's model on your real table. Ask for it (*"mets dans ce projet
ton exemple à prendre avec les mains, pour le Quest 3"*), try it, then ask for yours in the same project (*"garde les mêmes gestes et
remplace le décor par une nature morte"*). A scene you ask for directly has the same hands. What the hands do:

| | In the headset | With the mouse |
|---|---|---|
| Take a piece, put it elsewhere | pinch it, carry it, open the fingers | drag it |
| Take the whole model | pinch its wooden edge | |
| Make it bigger, turn it | pinch with both hands, then move them apart or around | the wheel; drag beside the pieces |
| Press a button, touch somebody | one fingertip | click |
| Wake the footlights | an open palm, close above them | point at them |

With the controllers, the trigger does what the pinch does, at a distance. In `index.html`, part 2 is the scene, made to be changed;
part 1 is what a scene is made with, and the others (the hands, the mouse, the headset) work for any scene.

The headset is on the same Wi-Fi as this computer:
1. Look at the page in the **Preview** first (LlmOnLan then puts three.js in the project), and press **Share on the LAN**. Leave
   it on until you have finished.
2. In the headset's browser, type the address the panel shows, with `http://` and the number at the end. The page opens, and says
   that the address must be trusted: headsets open a scene only from an address with a certificate (`https`), or from one you
   have vouched for.
3. To vouch for it: open `chrome://flags` in the headset's browser, search for `insecure`, type the same address in the field of
   *Insecure origins treated as secure*, choose *Enabled*, then *Relaunch*.
4. Open the address again, press the button, and allow the spatial data: without it nothing hides behind the real furniture.

**The number at the end is the same each time you share this project** (since v0.2.39), so step 3 is done once. Two things change the
address: another network, which gives this computer another number at the beginning; and another program that took the number at the end,
which the panel tells you. Vouch only for your own computer's address, and take it out of the field when you no longer need it.

**With a cable instead,** for somebody who develops for the Quest (developer mode on, Android's `adb` on this computer): press **Open
in browser**, read the number in its address (`http://127.0.0.1:52144/`), run `adb reverse tcp:52144 tcp:52144`, and open
`http://localhost:52144` in the headset. The same number on both sides. No sharing and no flag, and this number stays the same from
one day to the next.

### Slides (slides)

*Since v0.2.29.* Ask for a presentation: *"un diaporama de 6 diapositives sur le cycle de l'eau pour
ma classe de CM2"*, *"slides introducing photosynthesis"*. The agent writes one `index.html`: one slide at a time, at
the screen's 16:9. Pick the **Preview**'s *Projector* size to see a slide as the class will. Present with → and ← (or
a click; F for full screen), and print it from the browser: one slide a page, or save it as PDF. The speaker's notes
are hidden on screen. Pictures come only from files in the project.

### A film made of code (motion)

*Since v0.2.33.* Ask for a short film, 10 to 30 seconds: *"un titre animé de 10 secondes pour nos portes
ouvertes"*, *"a 20 second film of these figures"*, *"une vidéo de 30 secondes qui présente le projet, avec les images de refs"*. The agent
writes one page made of **shots**, with people, objects and places that LlmOnLan already knows how to draw. **Name a style in your message, or let
the agent choose:** *affiche* (a flat poster), *papier découpé* (cut paper), *riso* (two printed inks), *carnet* (drawn by hand, or chalk on a blackboard),
*pâte à modeler* (soft 3D clay), *bande dessinée* (comic strip), *néon* (light in the night),
*matière et lumière* (solid things on a small stage, with real shadows). In the **Preview**:
- **Play** shows the film. **Contact sheet** shows it as a strip of pictures, each with its moment and how much changed since the one
  before.
- LlmOnLan checks the film by itself, and says under it what is wrong: a shot that is empty or does not move, words cut by the edge, hard to
  read, gone before one can read them, or on top of a subject, a head cut by the edge, somebody who walks backwards. **Try to fix the errors** sends that to the agent.
- **The agent does not see its film.** To show it: **Contact sheet**, then **Annotate**, a few marks and words, **Send to the agent**.
- **Make the film (.mp4)**, then **Save**: 1920 × 1080, with the sound. Twenty seconds of film take from a few seconds to two and a half minutes to
  make on a strong computer: *néon* and *pâte à modeler* are the slow ones, and *matière et lumière* the slowest (up to about five minutes). Stay in LOL Vibe until it is done: leaving empties the Preview.

It can use pictures, video clips (.mp4, .webm) and sounds that are **in the project's folder**: a clip made in Blender, a picture from
ComfyQ, a voice you recorded, your logo in SVG (it is redrawn in the film's style). It does not make those itself.

**The easier way, since v0.2.34: the tab LOL Motion.** The same films, as a list of shots: change a shot's sentence, its length, its place, or press **Redo this shot**, and the others stay as they are. See the tab **Docs**, tutorials 17 to 21.

### A page in the Computer (computer-box)

*Since v0.2.29.* Ask for something you made in a project to work in the **Computer**: *"make this
3D scene work as a box in the Computer"*, *"je voudrais ce croquis p5 dans le Computer"*. The Computer's boxes run
their code in a sandbox of their own (three.js r160, p5, no files, nothing from the internet), so the agent writes a
second file next to your page, such as `computer/scene.js`, and leaves the page as it was.
- **Without *Use the Computer*:** in the Computer, add **＋ ▸ three.js scene** (or *p5.js sketch*), press **Edit code**
  on the box and paste the file. Press **▶ Live** on the box to turn the scene with the mouse (Esc gives the mouse back).
- **With *Use the Computer*** (the panel's **⋯**): the agent places the box itself, and can wire it to others. A
  reading from a board, for example, goes to a Code box that writes the scene with that number in it.

### Boards and sensors (devices)

*Since v0.2.29.* **Untested on a board** (the owner, 2026-12-14: the focus is the digital part; no board test until the owner says). The sketches are checked against a stand-in for
Arduino's libraries only, never compiled for a board or uploaded: treat them as a start, not a finished build. Ask for a sensor or a board: *"un capteur de température sur une carte Arduino,
affiché dans le Computer"*, *"an ESP32 on our Wi-Fi reads a potentiometer"*. The agent writes:
- the **sketch** (`temperature/temperature.ino`), for you to open in the Arduino IDE and upload;
- a `README.md` with the wiring and the steps;
- the boxes to place in the **Computer**.

The board speaks the Computer's language: one reading a line, at 115200 baud. A **Receive** box reads it over the USB
cable, or from the farm's message bus for an ESP32 on Wi-Fi. A **Code** box decides, a **Preview** shows it, and a
**Send** box answers the board.
- **You pick the board** (*Choose the board…*), and **you arm the outputs**: until then, every Send is a dry run.
- **A project's page never talks to a board itself.**
- The Computer's **Learn ▸ Templates ▸ Talk to a board** and **A board on Wi-Fi** show the same thing ready to run.

The agent cannot upload to a board or test it: try the sketch with the Arduino IDE's **Serial Monitor** at 115200 baud
first, then close it so the Computer can use the port.

### Skills: on, off, and your own

*Since v0.2.28.* A skill is a set of instructions the coding agent follows when your request
matches it (`shader-art` for a shader, `graphify` for a map of the project). **Skills…** (the Project panel's **⋯** menu) lists
them, each with what it is for, *comes with LlmOnLan* or *yours*, and a switch.
- **Off:** the agent goes without it from the next message, in every chat. Its folder waits in `skills.off`, beside
  your skills folder, with any change you made; a new version of LlmOnLan does not switch it back on. **On** brings it
  back. A switch waits while the agent is working.
- **Your own:** **Open skills folder**, put the skill's folder there (a folder with its `SKILL.md`, the format Claude
  Code and other agents use), then open **Skills…** again. It works from your next message. Read a skill before you add
  it: the agent follows what it says, inside your project.

### When the page has errors

*Since v0.2.28.* After a reply that changed your project, LlmOnLan runs the page once by itself,
hidden, for a few seconds. If it shows errors, they appear under the reply: *"The page shows 2 errors when it runs:"*,
each with its file and line. Press **Try to fix the errors** to send them to the agent as your message, or ignore them.
Nothing goes to the agent unless you press it.

- That hidden run reaches nothing outside your project: not the farm, not a device, not the internet.
- A page that loads code from the internet (an older p5 sketch, say) says *it was not checked*: without that code
  it would show errors it does not have.
- A page that gets data or pictures from elsewhere (the farm, a web address) says *the check runs the page offline*,
  and names where: that part did not run, so its errors, if any, are not in the list. A web font or a stylesheet gets
  no such line: no code waits for it.
- A page that never answers (an endless loop) is stopped after 10 seconds and says so.
- *Since v0.2.39.* A drawing with no place is said too: *"A drawing was given a position or a size that is not a number, so it does not show (sketch.js, line 24)."* The browser says nothing of it: the ball is
  simply not there. It is for drawings on a canvas (p5.js too), not for 3D.
- With **Plan first** on, the agent first answers the button with a plan: press **Go ahead** to let it fix the page.

## 4. Share on the LAN

**Share on the LAN** lets anyone on your network open the project in their browser: the panel shows the address,
with this computer's number on the network (such as `http://192.168.1.20:24622/`). Give that address exactly: one
with the computer's name in it is refused. It is **read-only** (nobody can change your files through it), for this project
only, and it **stops** when you press **Stop sharing** or close LlmOnLan. Shared again, the project has the same number at the end, and no other
project ever gets it: an address you gave last week opens this project while you share it, and nothing the rest of the time. The first time, Windows may ask whether
LlmOnLan may accept connections: allow it on private networks.

## 5. GitHub (or any git server)

History → **GitHub** (folded):
1. Create an empty repository on GitHub and copy its `https://…/project.git` address. **Save address**.
2. Make a token: GitHub ▸ Settings ▸ Developer settings ▸ Personal access tokens ▸ **Fine-grained**, with
   *Contents: read and write* on that repository only. Paste it, **Save token**. LlmOnLan keeps it **encrypted by
   this computer** and never shows it again; **Forget the token** removes it. There is one token per server: every
   project that pushes to github.com uses the same one, so give it access to each of their repositories.
3. **Push** sends the project's history to GitHub. **Pull** brings newer commits from GitHub here — only when this
   copy has nothing the other lacks (your own work is kept and committed first; if both sides changed, the pull
   is refused with a sentence).

A Gitea on your LAN works the same way (an `https://` address).

## 6. What leaves this computer

- Your requests and the files the agent reads go to **the farm's model** (on your LAN), like any chat. A picture you
  drop, paste or add goes with your message and is kept with the chat on this computer (in a project chat, the agent
  also keeps its copy, for 30 days). A picture in **refs**, or the picture Annotate takes of your page with your marks,
  goes when the agent reads it. The farm keeps nothing.
- **Push** sends the project to the git server you typed, only when you press it. **Share on the LAN** serves it
  on your network until you stop it.
- The agent's own telemetry and cloud features are switched off; it talks to nothing else — except, with **Use the
  Computer** on, the Computer on this same machine (127.0.0.1), whose boxes follow their own rules (a Send reaches a
  device only once you armed the outputs), and your Home Assistant when you linked one in Preferences (a command
  switches a device only while you allow home commands; see [HOME_ASSISTANT.md](HOME_ASSISTANT.md)).
- **On a schedule** sends nothing new: each run is an ordinary message to the farm's model, like one you typed.
- **The page check** after a reply runs on this computer and reaches nothing outside the project. Its errors go to the
  farm only when you press **Try to fix the errors**, as your own message.
- Everything else stays here: the project folder, its history (`.git` inside it), and the chat.

## 7. When something goes wrong

| You see | Do |
|---|---|
| *The coding agent is not installed on this computer yet* | Press **Install the coding agent (about 120 MB)** (the panel). |
| *No farm is connected* | The pill at the top: pick a farm. |
| *The model ran out of room before it finished* | Ask for a smaller change, or pick a model whose line in the model menu says *good at editing code* (Gemma 4 26B, qwen3.8 or nemotron, when the farm serves one; Qwen4 since v0.2.31). |
| *The coding agent cannot work in this folder …* | Windows only: the data folder is on a second drive, a USB stick or a network folder. Move it into your user folder (Preferences ▸ Data location), then send again. |
| *This file changed since you opened it … so it was not saved* | The agent edited it meanwhile. Copy your changes, click the file in the list (the new version opens), paste them back, **Save**. |
| *The coding agent stopped before it answered* | Ask again: it restarts, and it gets a short recap of the chat. |
| *The coding agent finished without a word, and changed no file* | It only read the project. Ask again, saying what to change. |
| *The coding agent stopped before it did anything* | The model only thought, then stopped (seen with Gemma 4 26B on Ollama, about 1 time in 30). Nothing changed: send your message again, or press **Regenerate**. |
| *… refused the token* | Make a new token with *Contents: read and write* on that repository, and save it again. |
| *… both have changes the other lacks* (Pull), *… has changes this copy does not have: pull first* (Push) | Your work is safe (committed). Pull brings the other side's work only when this copy has nothing new; otherwise bring it another way, or keep this copy. |
| *This project's folder is not there any more* | It was moved or deleted outside LlmOnLan: put it back in `LOL Studio Projects`, or press **Other project**. |
| The Preview is blank | Open **Code**: is there an `index.html`? Ask the agent to make one, or pick another page in the list. |
