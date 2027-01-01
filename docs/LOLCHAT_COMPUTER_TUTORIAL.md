# The Computer — a tutorial

The Computer is a canvas where you place **boxes**, draw **wires** between them and run them. What
a box makes travels along its wires to the next box. The boxes that think ask a model on the farm;
the others (text, pictures, code, views, controls) do their work on your own machine. It is a
small visual program you assemble in a few minutes and re-run all afternoon, because on our own
farm re-running costs nothing.

It is **not** a mind map and not a chat with a diagram. There is no cloud and no API key. Every
graph you make is saved on this computer, in the Computer's own library — which lives in your data
folder (Preferences (⚙) ▸ **Data location**) with the pictures, PDFs and sounds in its boxes and the files
its File boxes write, so moving that folder takes all of it along.

> Kept in step with the app (last: the Trace box, the sketch's second try and Classify's item cap, 2026-12-14). The design, built and archived, is in
> [COMPUTER_PLAN.md](archive/plans/COMPUTER_PLAN.md); [COMPUTER_STATUS.md](archive/COMPUTER_STATUS.md) is a dated
> report up to 12 Oct.

---

## Opening it

The tabs are at the top: **LOL Chat · LOL Motion · LOL Vibe · LOL Computer · Docs**. Press **LOL Computer**. The
app remembers which one you were on, so the next launch opens there again.

What you see, left to right:

- **The library** (sidebar). **New** makes an empty graph, **Import…** adds a graph from a
  `.lolgraph.json` file, and the search box filters the list. Each graph is a card with its title,
  how many boxes it has and when it last ran. Hover a card for **Rename**, **Duplicate**,
  **Export…** and **Delete**. Below the list is the **Learn** shelf. Drag the sidebar's right edge
  to make it wider.
- **The run bar**, above the canvas: **Run all** (with **Stop** beside it while a run is going),
  counts of boxes and generations, how much of the Cap the last run used, a sentence about the last
  run (and **Run everything again** when nothing needed a re-run), **Outputs** when the graph has a
  Send, a Home command or a Trigger box and **Panic** with a Send or a Home command (see
  [the Send box](#acting-on-the-world-the-send-box)), **?**
  (what is this?), **Publish** (see [Publish a graph](#publish-a-graph-a-tool-for-a-chat-the-back-of-a-page)), and **● Record log** (see [COMPUTER_DEBUG_LOG.md](COMPUTER_DEBUG_LOG.md)). Hover
  any button for what it does.
- **The canvas**, with its toolbar: **＋ Add a box**, the **Select (V)** and **Hand (H)** tools, the
  zoom cluster (**−**, the zoom %, **+**, **Fit**), **Undo**, **Redo**, **Tidy**, **Export…**,
  **Replace from file…**, the **Cap** field and the **Think all** box. The model is left to think
  (its own default; the measured models do) before a yes/no decision (a **Condition** or a **Filter** that asks the model) and before it writes
  text. Unticked, it writes code (a p5.js, three.js, SVG, HTML or Code box's program) and answers lists, JSON and agent
  steps straight away: faster and lighter on the farm (a Creative coding sketch: 14 s instead of about 3 minutes, measured
  on Qwen3.8), and nearly as right on those in a measurement. Ticked, it thinks before all of them: more careful, but
  several times slower. It starts unticked, the app remembers it, and it applies from the next run.
- **The drawer**, on the right, when something is open in it: a value you clicked, or what a box
  sent and got (see [Read the prompt before you pay](#step-4--read-the-prompt-before-you-pay)).
  Drag its left edge to resize it.

A new, empty graph offers **Take the tour · Open a template · Add your first box**, plus one-click
picks for the most common boxes.

---

## The fastest way in: the Learn shelf

The **Learn** shelf in the sidebar holds a tour, the lessons and the templates. A lesson opens as
**your own copy** of a small graph, with a **step rail** docked at the bottom-left of the canvas.
The rail shows one step at a time and **ticks it when you have really done it**: nothing is typed
for you, and nothing ticks by accident.

| On the shelf | What it teaches | Farm |
|---|---|---|
| **The tour** | Move around, add a box, wire two together, run, delete, undo. | not needed |
| **1. hello, farm** | An Instruction is a prompt you can point at and run. | one generation |
| **2. wires carry values** | A box runs when the boxes that feed it have finished. | two per pass |
| **3. arrow labels are names** | Name an arrow, and the Instruction can use that name. | one per run |
| **4. make a picture** | Ask the model for an SVG, and watch it drawn. | one |
| **5. code counts, the model names** | A Code box adds up a table; the model says what the totals show, in words only. | one per run |
| **6. a loop that stops** | Close a ring of boxes through a Toggle: the run stops by itself at its ceiling, and the Toggle is the brake. | not needed |
| **7. listen and speak** | Record a question with ● Record, turn on **Listen**, and a model answers; **Speak** says it — then with this computer's own voice, which sends nothing. A farm whose Speech to text is off gets a saved transcript. | one |
| **8. a picture to a model** | **Take a picture** with the webcam, wire it into an Instruction: the picture travels inside the request to a model that can see. Then ask the same picture something else. | one per run |
| **9. act on the world** | A **Send** box does a dry run first; arming the outputs is your choice in a dialog that lists every target; then a real OSC message goes to port 9000 of this computer, and **Panic** stops it all. No hardware needed. | not needed |
| **10. hear the world** | A **Trigger** on a clock runs the graph by itself — only while the outputs are armed and the Computer is on screen, at most one run every few seconds. (On a farm with the message bus, a board's message can start it instead.) | not needed |
| **11. an agent with tools** | An **Agent** works in steps: code in the sandbox over the readings you wire in, then the answer, with every step under *How it got there*. **Steps at most** is its brake. | one per step |
| **12. open data** | An **Open data** box reads a data.gouv.fr dataset (a copy ships with the lesson, so it runs offline); code charts a column with data.gouv.fr's counts; a model that can see says what the chart shows, in words. | one per run |
| **13. read the room** | A **Home** box reads the room's sensors from your Home Assistant (a reading of a studio ships with the lesson, so it runs without a home); a model says how the room feels, and **Speak** says it. | one |
| **14. switch the home** | A **Home command** box does a dry run first; it acts only once you allow home commands in Preferences **and** arm the outputs; **Panic** makes it a dry run again. No home needed to walk it. | not needed |
| **Research → problematic** (template) | One topic, five angles, one problematic, two design concepts. Nothing in it is looked up: the model writes from what it learned, and can invent a project, a name or a number. Check each one. | about 8 |
| **Creative coding** (template) | A brief becomes a p5.js sketch you can run, read and edit. | about 1 |
| **Read the news** (template) | The Hacker News front page, labelled by the model from **your** categories, counted by code, charted as an SVG that answers **your** question. A copy of the page ships with it, so it runs offline too. | about 3 |
| **Analyse a dataset**, **Ask a dataset** (templates) | A data.gouv.fr dataset read, explained, charted and questioned — the second through an Agent. See [French open data](#french-open-data-the-open-data-box) below. | about 3 · up to 8 |
| **Ask out loud** (template) | Lesson 7 as a ready graph. | about 1 |
| **Talk to a board**, **A board on Wi-Fi** (templates) | An Arduino or ESP32 on the USB cable or the farm's message bus, both ways. | no generation (Wi-Fi: the farm's bus) |
| **Voice persona** (template) | Design a voice bot: a persona (a French museum guide), a **Converse** box set to French, a **Voice face** to ▶ Live, and an Instruction that reads the conversation and says how to improve the persona. See [Talking with a voice bot](#talking-with-a-voice-bot-the-converse-box) below. | one per turn (12 at most), and one |
| **Count what is on the table** (template) | The camera gives names, a **Code** box counts them, and a ▶ Live sketch remembers the last minute: a full square for what is there, an empty one for what was taken away. | no generation, no farm |
| **The pose game** (template) | Copy the blue figure with your body: a ▶ Live sketch compares the directions of your limbs with its own, near or far, standing or seated (**Arms only**). | no generation, no farm |
| **Morning briefing**, **Comfort advisor**, **Energy report** (templates) | Your Home Assistant's weather, calendar and room said as a briefing; CO2 and temperature judged by code, a suggestion said, and a fan turned on when the air is stuffy; a plug's day charted by code and described by a model. See [Your home](#your-home-the-home-and-home-command-boxes) below. | about 1 each |

On the rail:

- **Show me** moves the canvas to what the step is about and flashes it. If you deleted that box,
  the button reads **Put it back** and restores it where the lesson had it.
- A step you can only read (like "read what will be sent") has **Got it**.
- **Reset lesson** asks, then puts the lesson's graph back as it shipped. One Undo takes the reset
  back.
- **No farm, or the farm too busy?** When a box cannot get an answer, the rail offers **Use the
  saved answer**. The box then shows the lesson's recorded answer with a *demo answer — not
  generated* badge, and you can finish the lesson.
- The **–** folds the rail to a pill. A lesson resumes where you left it, even after a restart.

The **?** in the run bar explains the Computer in a few sentences and leads to the same shelf.

### Every box has an example: its own **?**

Each box has a small **?** in its title bar, next to ▶. It opens that box's **example**: a small graph in
your library with a yellow note saying what the box does, what goes in, what comes out and how to use it
on the Computer (with short snippets), next to a tiny setup that already works. Press **Run all** to watch
it (the note says what to press when Run all is not enough: ▶ on a drawing box, a Button's face, arming
the outputs for a Trigger), and change anything to try your own idea. The graph is titled
*Example — <the box's name>*. The **?** opens the same example graph next time; delete it
from the library and the next **?** makes a fresh one. There is one for every box in the **＋** menu,
including the presets (a p5.js sketch, *Write code*, *Describe a picture*…).

---

## Part 1 — build a graph by hand

You will make: a brief in a **Text** box → an **Instruction** that writes from it → the answer in a
second **Text** box, and then a picture. About ten minutes the first time.

### Step 1 — a new graph, and a Text box

Press **New** in the library. The new graph opens on the canvas; double-click its card (or hover
it and press **Rename**) to name it.

Press **＋ Add a box** in the toolbar (or **double-click** an empty spot of the canvas, or
**right-click** it: the box then lands where you clicked). The menu is grouped — **Bring in ·
Think · Show · Control · Annotate** — and you can type to search ("picture", "model", "p5"). Pick
**Text** under *Bring in*.

Click into the Text box and type your brief, for example:

```
A small studio that does VR, projection and installation work. Dark by default, reads as a
workshop rather than an agency, shows a lot of photography.
```

**On screen now:** one box titled *Text*, its state reading **Not run**, your words in it. A Text
box with nothing wired into it is simply the text you typed.

### Step 2 — an Instruction, and a wire

**＋ Add a box → Think → Instruction.** Move it to the right of the Text box: drag it by its
title bar. Boxes snap to a grid.

Wire them: put the pointer on the **dot on the right edge of the Text box**, press, and drag. A
line follows the pointer. Let go **on the Instruction** — on its left dot, or anywhere on the box:
the box it will plug into is outlined while you hover it, and the wire goes into that box's first
free input that takes what the wire carries. The wire stays drawn between them (a screen reader
hears *"Text now feeds Instruction"*).

A wire that cannot be made is refused **on the spot**: it snaps back, and a short message says why and
what to do instead: the input already has that wire (or takes only one), a box cannot feed itself, the box cannot
take what the other one hands on, or a loop with nothing in it that can
stop it (see [Loops](#loops-and-the-limits-of-a-run)). Let go on empty
canvas and nothing is made.

To unplug a wire, drag its end off the input and let go on empty canvas, or hover the wire and
press the **✕** beside its name. Drop the end on another box (or its dot) instead, and it is
re-plugged there. **Ctrl+Z** undoes any of it.

### Step 3 — name the arrow, then write the instruction

Every wire carries a dashed **name me** tag at its middle. **Click the tag**, type `brief`, press
**Enter**. (Or select the wire by clicking its line and press **F2**, or just start typing.)

Now click into the Instruction's text area and write what you want, using that name:

```
From the brief, propose five colours for this studio's website: a background, a surface for cards,
one accent, and two text colours. Give each a name and a hex value.
```

Why name it: the model receives each wired input under a heading. A named arrow arrives as
`## brief`; an unnamed one as `## Input 1`, and the model has to guess what it is. A name the
instruction does not mention is flagged on the box (*not named, still sent: …* — it still goes to the
model, under its heading), and so is a name the instruction mentions but no arrow carries.

The Instruction's own controls:

| Control | What it does |
|---|---|
| **Model** | **Automatic** (the farm's default model) or any model the farm serves. Each Instruction has its own. |
| **Answer shape** | **text**, **list** (an array of items — the next box then runs once per item) or **JSON** (checked against the **JSON schema** you paste before it becomes a value). |
| **Seed** | Empty: a new seed every run, so ▶ again gives a new answer. A number (type one, or 🎲): the same seed every time. After a run the box shows *last run: …* with **Keep**, which pins the seed of the answer you are looking at. While this window is open the Computer re-uses the answer it already has; asked again, most models repeat it, but some still vary. |
| **Fill in {names} with their values** | Appears when your instruction writes a name in braces, like `{brief}`: that short text is put right there instead of under its heading. |

### Step 4 — read the prompt before you pay

Under the instruction, a grey line reads something like *sends 64 words · 1 named input*. **Click
it.** The drawer opens on the right on the **Sent** tab: the system message, each input under its
heading, your instruction, and the call's settings — exactly what will be sent, before anything is
spent. After a run, **Got** shows the reply word for word and **Cost** shows the time, the tokens
and whether it is a *new answer* or an *answer reused, nothing sent*.

### Step 5 — run it

Press **▶** in the Instruction's title bar. It goes **Queued → Running → Done**: a model on the
farm is writing, not this laptop. When it is done, the box shows the start of the answer and a cost
line such as `1.8s · 412 tokens`. **Click the answer** to read the whole of it in the drawer.

Two ways to run:

- **▶ on a box** runs that box and everything after it — and first any box before it that has not
  run yet, because it needs their values.
- **Run all** in the run bar runs every box that has not run or needs a re-run (**Needs a re-run**
  is what a box says after something it depends on changed). **Ctrl+Enter** on the canvas does the
  same.

When nothing needs a re-run, the run bar offers **Run everything again**: every box runs, and
Instructions on *new each run* get new seeds.

**Stop** (in the run bar, or **Esc** on the canvas when nothing else is open) ends the run. Every
box that finished keeps its answer.

### Step 6 — land the answer in a Text box

Add a second **Text** box and wire the **Instruction → Text**. Press ▶ on the Instruction again.
The answer lands in the Text box, **rendered** — headings, bold, lists, tables, code — and is passed
on to whatever that box feeds.

- **Double-click** its words (or press **✎ Edit**, or select the box and press **Enter**) to edit
  the markdown source.
- **Lock** means "keep what I typed": a locked box does not let the next answer replace it. Typing
  into a box that has a wire coming in locks it for you, and says so; one **Ctrl+Z** takes both back.
- **↺ Clear** shows what you typed again instead of what arrived.
- **Copy** copies its text — all of it, even when a very long text shows only its first 64 KB. You
  can also select words with the mouse and press **Ctrl+C**.

### Step 7 — a picture

**＋ Add a box → Think → Write an SVG**, and **＋ Add a box → Show → SVG** (the SVG box is also one
click away in the menu's first strip, *Draw with code — no farm needed*; the Write-… boxes are only
under *Think*). The SVG box draws its own starter code straight away, and redraws as you edit its
code.

Wire **Write an SVG → SVG** (drag from its right dot onto the SVG box), write what to draw in the
Write an SVG box, and press **▶ on the SVG box**: the Instruction runs first, then the box draws
the model's picture instead of your code. **Keep my code** makes the box draw your own code again,
whatever arrives. **Save .svg** / **Save .png** write the picture to a file.

The same pairs exist for **p5.js sketch**, **three.js scene** and **HTML page**. Those three run in
the sandbox — no network, no access to your files — and come back as a picture of their first
frame, until you press **▶ Live** (below). SVG and **Markdown view** draw directly, without the
sandbox.

**A p5.js sketch gets a second try** (since v0.2.27).
- When the sketch a *Write a p5.js sketch* box wrote fails on its own code (an error at a line, or a draw that never
  returns), the box gives the model its code and the error, and asks once more.
- The box then says *asked once more*, with the first error.
- That second ask counts as a generation, like any other. If its sketch fails too, the Preview says so.

Two more boxes sit under *Show*. **Code** runs plain JavaScript in the sandbox on what arrives
(`inputs.in` is an array; return text, a number, an array or an object). **Preview** is the box
behind all six: its *Read it as* menu (**Automatic**, **Markdown**, **SVG**, **Web page**,
**three.js**, **p5.js**, **Graph (JSON)**) picks how to show what arrives.

### No need to write the code yourself

A Code box does not have to be written by you:

- **＋ → Think → Write code** is an Instruction you give in plain words (*count how many items there are in
  each category*). Wire the data into it too, so the model sees its shape, and wire its answer into the
  Code box's **code** port (the data goes into **Inputs** as usual). On **Run all** the model writes the
  program and the Code box runs it. The model is *told* to compute every number from the data; nothing
  forces it, so the Code box shows the program it ran: read it. Type in it and it becomes **yours** (the model's next version is then
  ignored); **Use the model's code** gives it back to the model. **d3** (v7) is there for any code that
  uses it: its scales and shapes turn counted numbers into an SVG chart a Preview draws.
- **What it does** at the top of every Code box is a line of plain words. **Hide the code** folds the
  program away behind it, so a graph reads as a list of steps, not a wall of JavaScript. **Show the code**
  opens it again. Folding changes nothing a run computes.

### Let the model see what it drew

A Preview hands on a **picture** of what it drew: an SVG, a p5.js sketch, a three.js scene or a web page,
as a PNG (a Markdown page hands on nothing). Wire it into **＋ → Think → Describe a picture** — an
Instruction that asks a model that can see (a vision model, like the farm's gemma4) to describe the picture
and list what to change. That is a **feedback loop**: *Write an SVG* → Preview → *Describe a picture* →
back into the writer's next attempt. When the writer returns new code, ▶ on it redraws the Preview (a Live
box restarts with it) and the describing model looks at the new picture. The picture goes to the farm
inside that Instruction's request, like an Image box's.

### Edit the code, go Live, orbit the camera

- **Edit code** on any of these boxes opens its code in the drawer on the right: a big editor with
  line numbers. It is the box's own code — typing in either place changes both — and the box
  redraws as you type. **▶ Run code** (or **Ctrl+Enter**) redraws it now. **Tab** indents
  (**Shift+Tab** takes it back), **Enter** keeps the indentation, **Ctrl+Z** undoes, and **Esc**
  closes the editor and puts you back on the box.
- **When the code fails**, the sentence appears under the editor with **Go to line N**, and that line
  is marked in the margin.
- **▶ Live** (p5.js, three.js, HTML) runs the box's code for real, inside the box: it animates and
  hears the mouse and the keyboard. Click in it to give it the keys; **Esc** or a click outside gives
  them back. One box is Live at a time; **■ Stop** puts the picture back. A Live box pauses when it
  scrolls off screen, when you switch to another surface, or when the window is hidden, and it starts
  again when it is back. It is still Live when you reopen the graph, until you press **■ Stop**.
- **Orbit the camera.** The three.js starter calls `lol.orbit(camera)`: when Live, drag to turn around
  the cube, use the wheel (or pinch) to zoom, right-drag or Shift-drag to pan. Put the same line after
  the camera in your own scenes; the **Write a three.js scene** Instruction tells the model to. In
  p5.js, `mouseX`, `mouseY`, `mouseIsPressed` and `keyPressed()` work when Live: the starter's ball
  follows the pointer while you hold the button, and any key turns it back.

### A map of a project: the Graph box

**＋ → Show → Graph** draws a graph from JSON: nodes, and the links between them. Its code is the JSON
itself — the starter is a small graph of six nodes — and it reads **graphify's `graph.json`**, the file
the IDE's **graphify** skill makes a model write for a project (`graphify-out/graph.json`), as well as
any `{nodes, links}` or `{nodes, edges}` (a node needs an `id`; a link a `source` and a `target`).

- **Colour is the community** (the group a node belongs to); the best-connected nodes are labelled (all
  of them in a graph of up to 150). A **solid** link is *EXTRACTED* (written in the source), a
  **dashed** one *INFERRED*, a **dotted** one *AMBIGUOUS* — graphify's confidence.
- It is drawn in the sandbox with the d3 that ships with the app — nothing is loaded from the web — and
  comes back as a picture, fitted to the box's Width × Height. **▶ Live** lets you **drag the nodes**
  (the others follow), zoom with the wheel and pan by dragging the paper.
- Wire in whatever holds the JSON — a Code box that builds it, a Fetch box, an Instruction that writes
  it — and the box draws that instead of its own. **Save .json** writes the JSON, **Save .png** the
  picture; like every Preview, it hands the picture on to *Describe a picture*.
- A broken JSON says so and names its line (**Go to line N**). A graph bigger than **1000 nodes or
  5000 links** shows a sentence instead of a drawing: split it, or keep one community.

### Step 8 — tidy, undo, change one word

- **Tidy** lays the boxes out left to right. It only ever happens when you press it, and one
  **Undo** puts everything back.
- **Undo/Redo** (the buttons, **Ctrl+Z** / **Ctrl+Shift+Z** or **Ctrl+Y**) cover what you built:
  placing, moving, resizing, wiring, naming, editing a setting, importing. Answers a run computed
  are not undone, because they are not edits.
- **Change one word in the brief and press Run all.** Everything after it goes **Needs a re-run**
  and runs again; nothing else does. That is the loop the Computer exists for.

---

## Part 2 — import the examples

Two worked examples ship in [examples/](examples/):

| File | What it shows |
|---|---|
| [`palette-check.lolgraph.json`](examples/palette-check.lolgraph.json) | The model judges, JavaScript checks: a palette proposed by the model, its WCAG contrast computed exactly by **Code** boxes, a swatch sheet drawn, a `tokens.css` written by a **File** box. **One** generation. |
| [`fanout-pitches.lolgraph.json`](examples/fanout-pitches.lolgraph.json) | Fan-out: six topics, one run, six generations, joined back into one file. |

Both are rebuilt by [`examples/build-examples.mjs`](examples/build-examples.mjs) and run end to end
by the harness scenario
[`shell/test/chat-harness/scenarios/examples.mjs`](../shell/test/chat-harness/scenarios/examples.mjs).

**To open one:** press **Import…** in the library and choose the file. It becomes a **new graph** in
the library; nothing you had open changes.

The canvas toolbar's **Replace from file…** is different: it puts the file **in place of the open
graph**, after asking — *"This graph already has 4 boxes. The file replaces them; one undo takes it
back."* Dropping a `.lolgraph.json` onto the canvas does the same, with the same question.

*The palette example was made before the Preview family: its swatch sheet is drawn by a **Render**
box, which still loads and draws but is no longer in the ＋ menu. Today you would use an **SVG** box.*

### What fan-out is

In the pitches graph, **Split** turns the Text box's six lines into a **list** of six items. The
Instruction takes text, not a list — and that is not an error, it is the fan: **the Instruction
runs once per item**, and what it makes is a list of the same length. The fan carries on until a
**Collect** box joins it back into one value (*Join as*: bullet list, numbered list, JSON array or a
template per item).

While it runs, the Instruction counts `4/6`, and its cost line then reads something like
`11.4s · 2130 tokens · 6 calls`. **One failing item does not stop the others**: the box lists the
items that failed, by number, and the rest keep their answers.

Other boxes for lists: **Filter** keeps the items that match (*Contains*, *Matches*, *Length is*,
or *The model says yes*, which asks the model about each one), and **Repeat** runs what comes after it several times, for variations.

### Save a graph to a file

**Export…** — on a library card, or in the canvas toolbar for the open graph — asks one thing:
**Include results**, ticked by default. Ticked, the file carries the answers and pictures the graph
already made (so it is bigger); unticked, only the program.

---

## Part 3 — pictures, PDFs and sounds

Drop a file on an empty part of the canvas, and it becomes the right box where you dropped it: a
picture becomes an **Image** box, a PDF a **Document** box, a sound file a **Sound** box, a text
file (.txt, .md, .csv, .json) a **Text** box. Anything else is refused with a sentence. You can
also add the box from **＋ → Bring in** and then drop a file on it, click it to choose one, or paste
one while it is selected.

Every box that holds a file has a **takes:** line saying whether what it holds can be used where it
is wired: ✓, ✗ with the reason, or ? when the farm does not say.

- **Image.** Stored on this computer, downscaled. **Take a picture** shows this computer's camera in
  the box; **Capture** keeps one frame and the camera goes off at once (**Cancel** keeps nothing). Wired into an Instruction, the picture goes to
  **that Instruction's model** as part of the prompt. When the farm does not list that model as
  able to see pictures, the box says so and nothing is sent; pick a model that can in the box's
  **Model** menu.
- **Document** (a PDF). Kept on this computer. When a run needs the text, the farm's document reader
  reads it once, and only the text comes back and flows on. A PDF that states more than 60 pages is
  refused when you drop it; nothing is kept or sent.
- **Sound.** **● Record** records this computer's microphone until you press **■ Stop** (at most
  10 minutes, like a dropped file); the recording then works like a dropped sound file. It is kept and playable in the box (**▶ Play** / **■ Stop**). A sound wired into an Instruction
  passes on only its name and length, as text, and the box says so — unless you turn on **Listen: write
  down what is said**. Then, on a run, the recording goes to the farm's **speech to text**, which writes
  down what is said and keeps nothing, and the **words** flow on instead of the sound. The farm's
  operator turns speech to text on in the farm panel (it is off by default); on a farm without it the box
  says so and nothing is sent. A graph someone hands you always opens with Listen **off**: only you
  decide that your recordings leave this computer.

### Saying it out loud: the Speak box

**＋ → Show → Speak** says what arrives, out loud, and passes the same text on, so a graph can carry on
afterwards. Its **Voice** is either **this computer's** (the voices your operating system has: it works
offline and sends nothing) or **the farm's** (Kokoro, when the farm offers it: the text goes to the farm
to be spoken). **Automatic** uses the farm's voice when there is one. The box's **▶** (*Run this box and everything after it*) says it again; the run bar's **Stop** stops the voice.
Together with Listen, a graph can hear a question and answer it aloud: Sound (Listen) → Instruction →
Speak — **Learn → Templates → Ask out loud** is that graph, ready to record into.

### Talking with a voice bot: the Converse box

**＋ → Think → Converse** holds a real spoken conversation with the farm's model — no one behind a curtain:
you talk, it listens, the farm writes down what you said, the model answers, and the answer is said out
loud, sentence by sentence, while the model is still writing the next one. It is made for designing voice
interaction: who the bot is, how it takes turns, how long it makes you wait, and what its face shows.

1. **Its persona.** Wire a Text box into **persona**: who the bot is, its tone, its rules. Nothing wired:
   a plain persona, and the box says so. The box adds the spoken-style rules itself (a few short sentences,
   no lists, no markdown, one question at a time) and turns thinking off: a spoken answer must start fast.
2. **Its face.** Whatever Preview is **▶ Live** is the face: its code hears the conversation with
   `lol.on(...)`. **＋ → Show → Voice face** is a p5.js sketch that already does — a head that breathes while
   it listens, grows with your voice, closes its eyes while it thinks and moves its mouth with the voice.
   Change its code: that is the design work. In a sketch:

   ```js
   lol.on('*', (e) => { state = e.state; });           // every event: e.type, e.state, e.t (ms)
   lol.on('user.level', (e) => { level = e.level; });   // your voice, 0..1, 20 times a second
   lol.on('bot.level', (e) => { mouth = e.level; });    // the bot's voice, 0..1
   lol.on('bot.sentence', (e) => { said = e.text; });   // the sentence it starts saying
   // lol.voice = {state, last}: the conversation as last heard
   ```

   The events: `start`, `listening`, `user.start`, `user.level`, `user.end`, `user.cancel` (a cough),
   `transcript`, `not.understood`, `thinking`, `bot.text`, `bot.start`, `bot.sentence`, `bot.level`,
   `bot.end`, `interrupted`, `turn` (with its timings), `error`, `ended`. The state is one of idle,
   listening, hearing, transcribing, thinking, speaking, ended, error. With no Preview Live the box says
   *No face*.
3. **● Start.** Only this button opens the microphone — Run all, the ▶ in the title bar, a Trigger and
   Open WebUI's tools never do. Allow the microphone, and talk. The box shows **● Microphone on** in red
   for as long as it is. **■ End** ends the conversation after the sentence being said (pressed twice, at
   once; anything you say after it is not heard); the run bar's
   **Stop** cuts it at once; and **leaving the Computer** (or hiding the window) ends it too — it does not
   pause — and the microphone closes.
4. **The knobs** are the design material. **End of turn after** (ms of silence): short is an impatient bot
   that may cut you off, long a patient one that makes you wait. **Sensitivity**: whether a whisper starts a
   turn. **You can talk over it** (on by default): speaking while it speaks stops it, and what it had said is
   kept. Under **More**: the model, the farm's voice (`ff_siwis` is Kokoro's French voice; the field lists
   the farm's voices), speed and pitch, an **added delay** before it answers (latency as a material), **It
   speaks first**, a **“Not understood” line** (said when nothing usable was heard, for no generation),
   soft sound cues, and the limits (12 turns, 6 minutes).
5. **Read the numbers.** Under the last exchange: *heard in* (from the end of your speech to your words
   written down), *first word* (the model's), and **first sound** — from the end of your speech to the first
   sound of the answer: the wait you feel. The box's value, when it ends, is the transcript: every turn,
   what was said (an interrupted answer keeps what was said), and those timings. Wire it into an
   Instruction — *where did it make the person wait, interrupt them, misunderstand them?* — as the **Voice
   persona** template does.

What leaves this computer: each of your turns, cut to the speech (16 kHz, a few seconds), to the farm's
speech to text — written down and dropped, never kept; your words and the last turns to the farm's model;
each sentence of the answer to the farm's voice (or nothing, with this computer's own voice). Nothing is
recorded: no take is stored or logged. The conversation's text stays in the box, on this computer.

Use a **headset**: with loudspeakers the bot can hear itself and stop. The box raises its threshold while
the bot speaks, which is often enough; when it is not, turn off **You can talk over it**. Each answered turn
is one generation on the toolbar's **Cap**. On a farm whose speech to text runs on a GPU, a turn is written
down in a fraction of a second; on a CPU farm it takes a second or two, one person at a time.

### Acting on the world: the Send box

**＋ → Show → Send** hands what arrives to a device. **Send by** picks the transport:

| Send by | The target you type | What the value becomes |
|---|---|---|
| **OSC (UDP)** | host, port (9000), OSC address (`/lol`) | a number, a word, true/false — or a list of them as the arguments |
| **DMX over Art-Net** | host (a node, or a broadcast address), port (6454), universe | a list of channel levels (channel 1 first) or `{"12": 255}` |
| **MQTT publish** | broker host, port (1883), topic | the text, or the JSON of anything else |
| **WebSocket** | `ws://…` address (an ESP32, for instance) | the text, or the JSON |
| **HTTP POST** | `http://…` address | the text, or the JSON, as the body |
| **USB serial (Arduino, ESP32)** | the board you pick with **Choose the board…**, and its speed (115200) | one line: the text, or the JSON of anything else |
| **The farm's message bus** | a topic, like `lol/board1/led` (no `+` or `#`) | the text, or the JSON of anything else ([below](#boards-on-wi-fi-the-farms-message-bus-and-the-trigger-box)) |

The target is in the box's own settings: an arrow only brings the **value**, so nothing a graph computes can
choose where it sends. A model that builds graphs for you (Open WebUI's LlmOnLan Computer tool, or the coding
agent with Use the Computer on) can fill in a Send box's target, but it can never arm the outputs: the arming
question lists every target before anything leaves, and while you have them armed no tool can change the graph.
And the rules are the same for every graph, even one someone gave you:

- **Dry run by default.** Until you arm the outputs, a Send box only shows **Dry run — would send: …**
  and nothing leaves. A graph always opens as a dry run, and so does the Computer after a restart.
- **Arming asks first.** The run bar's **Outputs: dry run** button (it appears when the graph has a Send,
  a Home command or a Trigger box) asks before arming and lists every target of the graph. Armed, it reads **Outputs:
  LIVE**; press it again to go back to a dry run. Opening another graph disarms.
- **Panic** (next to it whenever the graph has a Send or a Home command box, armed or not) stops the run and every output
  at once, sends a **blackout** to every DMX universe the graph lit, and goes back to a dry run.
  Quitting the app does the same.
- **Limits:** at most 20 messages a second to one target, and DMX at most **3 frames a second per
  universe**, whatever address you send it to. That does **not** limit a fixture's own strobe channel, or
  lights you drive over OSC, MQTT, WebSocket or HTTP: keep strobes off. A message over the limit is held back, and the box
  says so.
- Never the farm's own ports. This computer is allowed (the arming question marks such a target *this
  computer*): OSC to TouchDesigner or Max on `127.0.0.1` is a
  normal target.

### Let Open WebUI build graphs for you

Open WebUI (the chat that comes with LlmOnLan) can use the Computer as a **tool**. In a chat, open the
**tools** menu under the message field and turn on **LlmOnLan Computer**, then ask in plain words: *"On my
Computer, make a graph titled Weather that fetches … and draws …"*. The model can list your graphs, open or
create one, add boxes, draw the arrows, change settings and run the graph, and it reads the results back to
answer you. You watch the graph appear on the Computer.

What it can never do: arm the outputs. A graph with Send boxes stays a dry run, and while you have the
outputs armed, the model can still read your graphs but cannot change or run one. What only you choose —
a Fetch address, an Open data link, the web hosts an Agent may read, a USB board, Listen, the devices a Home box
reads, a Home command's device and action — is left out of
what the model sets, and it tells you so. The connection stays on this computer (127.0.0.1): no other
machine can drive your Computer.

A linked home is different. The tool can also switch a device itself, without a box and without the outputs being
armed: only once you have allowed home commands, and only the devices you allowed.

### Publish a graph: a tool for a chat, the back of a page

*Since v0.2.33.* A graph that works can be used without opening the Computer. Press **Publish** in the bar above the canvas: a panel opens on the right.

1. Write its **name**, and **what it does** in a sentence. A model reads that sentence to know when to use the graph.
2. **What goes in:** tick the Text and Image boxes a chat or a page will fill in, and name them. The others keep what you put there.
3. **What comes out:** tick the boxes whose answer goes back, and name them. The panel proposes the names written on your arrows.
4. Turn **Published** on. The panel says how a chat sees it (`graph_…`), and the line a page uses (`run('…', { … })`).

- **From Open WebUI:** with the **LlmOnLan Computer** tool on in the chat, just ask; the model picks the graph by its sentence. A chat gives texts only: a graph that needs
  a picture is for a page.
- **From a page:** in LOL Vibe, ask for a page that uses your graph ([the LOL Vibe guide](LOLVIBE_IDE_GUIDE.md), *A page in front of a graph*). The
  first time, LlmOnLan asks whether that page may run it; the panel lists the pages you said yes to, with **Take back**.
- **It runs a copy:** your boxes, texts and answers stay as they are, and you can be somewhere else meanwhile. One run at a time: a bar above the canvas names the graph, with a **Stop**.
- **Devices stay a dry run**, and nothing runs while your outputs are armed. A File box does write its file.
- A graph that waits for a person or a device (Button, Confirm, Dialog, Converse, Receive, Trigger) can't be published: the panel says which box. Nor can a graph that came in a file, until
  you have run it once yourself.

### Write a prompt for ComfyQ

The same tool helps you write prompts for the image, video and audio models of
[ComfyQ](https://github.com/b2renger/ComfyQ), the studio's app for booking ComfyUI workflows. It only **writes the
text**: it never sends anything to ComfyQ and never looks for a machine. You paste the prompt into ComfyQ yourself.
To have pictures, videos or sounds made from the chat, turn on the separate **ComfyQ** tool instead (it needs the
farm's ComfyQ plugin): it books them on the network's ComfyQ machines.

1. In Open WebUI, open the **tools** menu under the message field and turn on **LlmOnLan Computer**.
2. Ask in plain words, naming the model or the workflow: *"Write me a prompt for FLUX.2 Klein: a lighthouse at night
   in a storm"*, or *"I have a photo of my cat on a windowsill: write the ComfyQ prompt to animate it with LTX 2.5,
   about 5 seconds"*. Ask *"Which models does ComfyQ have?"* to see the list.
3. The model reads that workflow's prompt guide (the official guide ComfyQ links for it, and its tip), the fields of
   its form and the sizes and durations the form allows. If your words fit several workflows (FLUX.2 Klein has six:
   text to image, edit, edit with a reference, two inpaints, depth control), it picks the one that fits what you
   have, or asks you.
4. You get the text under the name of each field (**Prompt**, and **Negative prompt** when the workflow has one),
   plus the size or aspect ratio and the duration to choose.
5. Open ComfyQ's discovery app, pick the box serving that workflow, paste the text into its form, set the size and
   duration it said, add your pictures or video if the workflow needs them, and book.

Where a workflow has no prompt guide in ComfyQ, the model says so and goes by the workflow's own description and the
example text ComfyQ ships in the field. The list of workflows comes with this app (it was read from ComfyQ's
workflows when the app was built): a workflow added to ComfyQ since then is not in it yet.

### A board on the USB cable: Send by USB serial, and the Receive box

An Arduino or an ESP32 plugged into this computer talks with a graph both ways, **one line = one message**:

- **Send** with *Send by: USB serial* writes a line to the board (a typed number, `led 1`, or JSON), with the
  same rules as every output: a dry run until you arm the outputs.
- **＋ → Bring in → Receive** hands on what the board writes: **the latest message** (its last line), or
  **every new message since the last run** (a list). A line that is JSON, like `{"light": 512}`, flows on as data, so a Code box reads
  `inputs.in[0].light`. Its face shows the last line live. Reading sends nothing anywhere.
- **Choose the board…** (on both) lists the boards plugged in; you pick one. Close the Arduino IDE's Serial
  Monitor first: only one program can hold a board.

The code to put on the board is in the repo, [`docs/examples/arduino/lol_serial`](examples/arduino/lol_serial/lol_serial.ino)
(an Uno, a Nano or an ESP32; it sets its LED from a number and sends its light sensor every half second).
The **Talk to a board** template on the Learn shelf carries the same sketch in a Text box to copy, and shows
the **round trip**: the board reports its light, a Code box decides "dark? LED on", and a Send writes it back.

### Boards on Wi-Fi: the farm's message bus, and the Trigger box

When the farm's operator turns on the **Message bus** (farm panel ▸ Plugins), the farm becomes a meeting
point on your network: an ESP32 on Wi-Fi (MQTT), TouchDesigner or Max (OSC) and every Computer (WebSocket)
publish and listen on the same **topics**, like `lol/board1/light`.

- **Receive** with **From** set to *the farm's message bus* listens to a topic (`+` is any one level, `#` anything
  below: `lol/+/light` hears every board's light) and hands on `{topic, data}`.
- **Send** with *Send by: the farm's message bus* publishes on a topic (a dry run until you arm the outputs).
- **＋ → Control → Trigger** starts a run **by itself**, on each message on a topic (a board's button) or
  every few seconds. It only does so **while you have armed the outputs and the Computer is on screen**; at
  most one run every few seconds (the messages in between only update what it hands on: the latest wins),
  and at most so many runs an hour. Its face counts events, runs and skipped messages, and says why nothing
  starts.

The ESP32 side is [`docs/examples/arduino/lol_mqtt`](examples/arduino/lol_mqtt/lol_mqtt.ino): it publishes
its light sensor and sets its LED from a topic. With a farm password, the board and the bus need it too.
**Learn → Templates → A board on Wi-Fi** wires the round trip: a Trigger on `lol/+/light` runs the graph on
each reading, a Code box decides (dark → LED on) and a Send writes `lol/board1/led` back; the sketch rides
along in a Text box.

### Data from the web: the Fetch box

**A graph someone hands you asks first.** A graph that came from a file, or boxes pasted from somewhere else, can carry
addresses and devices that nobody on this computer chose. So the first time it runs, however that run starts, the
Computer stops and lists them: each Fetch address, Open data link, website an Agent may read, device of your home a box
reads or switches, and USB board. **Cancel** runs nothing, and you can change the boxes and run again. **Run it** is
asked once for that graph. A model cannot run such a graph until you have. The templates and examples we ship do not ask.

**＋ → Bring in → Fetch** reads a web address you type: an open API (JSON) or a page. Press ▶: a JSON
answer flows on as data a **Code** box can pick apart; anything else flows on as text. Only that request
leaves this computer. The rules, so a graph someone hands you cannot misuse it:

- only **http://** and **https://**; no user name or password in the address;
- never this computer, a link-local address, or the farm's own ports (reach the farm through its boxes);
- at most **1 MB** of text, in at most 15 seconds;
- when the network is gone, the box keeps the **last copy** it read and says **Offline — kept the last
  copy**. A refusal or an error from the site never falls back.

### French open data: the Open data box

**＋ → Bring in → Open data** reads a dataset of **data.gouv.fr**, the French government's open-data portal.
Open a dataset on www.data.gouv.fr (or one of its files), copy the address from the browser, paste it in the
box and press ▶. It hands on:

- the dataset's **description** (title, publisher, licence, last update, its page);
- its **columns**, with what data.gouv.fr counted over the **whole file**: how many values are empty, how
  many are different, the ten most common with their counts, the smallest and largest numbers;
- a **sample** of its rows (*Rows to read*, 200 by default, at most 1000).

It reads CSV and Excel files that data.gouv.fr has turned into tables; for another file it says which formats
the dataset has. Only requests to data.gouv.fr leave this computer (the public API that the datagouv-client
library also uses), each checked like Fetch's, and offline it keeps its last copy.

**Learn → Templates → Analyse a dataset** makes it a small project: paste a link, write your question, press
**Run all**. Code turns data.gouv.fr's counts into facts; a model **reads them** (what the data is, what stands
out, which questions it can answer — in words); the page adds a table of every column with data.gouv.fr's own
numbers; a model **chooses the column to chart** and code draws it; and for **your own question** a model
writes a small program that the Code box runs over the sample (its answer says how many rows it saw). As in
*Read the news*, every number you see comes from data.gouv.fr or from the code: a digit a model writes becomes
**…**. A copy of the festivals list ships with the template, so it also runs offline.

### Your home: the Home and Home command boxes

With a **Home Assistant** linked in **Preferences ▸ Home Assistant** (its address on your network and a long-lived
token: see [HOME_ASSISTANT.md](HOME_ASSISTANT.md)), two boxes reach it. Nothing goes through a cloud: the app asks the
address you typed.

**＋ → Bring in → Home** reads the devices and sensors **you** choose: press **Choose…**, search, tick, **Done**. It hands
on their state now (a number stays a number, with its unit), a weather's **forecast** for the next days, a calendar's
**events** of the next 24 hours, and with **History (hours)** each one's values over that many past hours (168 at most;
up to 240 values per device; never where people were; 720 device-hours at most in one read, like 4 devices over a week or 30 over a
day), for a chart. Reading changes nothing in the home, and a coordinate or a street address is never in it. A person's
state reads `home` or `not_home`, never the name of a zone. With **no home linked** it hands on the copy it holds (a lesson's, a template's or its last reading) and
its face says so; a linked home that does not answer, or lacks the devices, is an error that tells you to choose.

**＋ → Show → Home command** tells **one** device to do **one** thing, both chosen in the box (**Choose…**, then the
**Action** list, which holds only what LlmOnLan allows for that kind of device). Its details, such as `{"brightness_pct": 40}`,
are in its own **With**. What arrives on its arrow is only the signal to act — never the details.
It is a **dry run** — the box says what it would do — until you do **both**:

1. **Preferences ▸ Home Assistant ▸ Allow commands…**: a dialog of the app lists the devices that may be switched;
2. **Outputs** in the run bar ▸ **Arm**: its question names every Home command of the graph, device by device, with
   its details. It cannot be armed while a run is going: a run never turns live half-way.

Panic, a reload or opening another graph makes it a dry run again (what was already switched stays as it is); closing
the app forgets the allowed devices.
These two steps are for the box. A chat with the **LlmOnLan Computer** tool on, or LOL Vibe's agent with **Use the
Computer** on, can switch a device itself once you have done step 1 alone: arming is not asked. Panic does not stop
that; click **Home commands on** in the top bar, or quit.
Never from LlmOnLan, even then: unlocking a lock, disarming an alarm, sounding a siren, opening a valve, a door, a gate
or a garage. At most one command a second per device and 30 a minute.

**Learn → Templates**: **Morning briefing** (weather, today's calendar and the room → a few spoken sentences),
**Comfort advisor** (code judges CO2, temperature and humidity, a model turns that into a suggestion that Speak says,
and only when code says the air is stuffy a Condition lets a Home command turn the fan on) and **Energy report** (a
power-measuring plug's last 24 hours drawn by code with its peak, average and energy used; a model that can see says
when the device worked and rested). Each ships a reading, so it runs without a home; press **Choose…** to use yours.

### A model that works in steps: the Agent box

**＋ → Think → Agent** is for a task that takes a few moves: *which 5 regions had the most museum visitors,
all years together?* Write the task in plain words, wire in what it needs (each arrow under its name), and
press ▶. Each **step** the model picks ONE tool and sees what came back:

- **run_code** — JavaScript in the Computer's sandbox (no network), over what is wired in and every earlier
  result. This is how numbers get computed: the agent is told to compute, never to guess.
- **fetch** — ONE web address, only on the hosts **you** list in *Web hosts it may read* (exact names, e.g.
  `tabular-api.data.gouv.fr`). Empty: no web at all. The same checks as the Fetch box apply.
- **laya** — the farm's Classify, over a list an earlier step made (when the farm has its Classify plugin on;
  Laya answers, or the farm's own model while its vLLM serves Qwen3.6 or Qwen3.8, as for the Classify box below).
- **answer** — the end.

The box's face says what it is doing (*Step 2 of 6: reading the web…*). Its answer comes with **How it got there**:
every step, and what its tool gave back, so you can check where each number came from. A step that goes
wrong (bad code, a host you did not list, an answer that is not the JSON asked for) is shown to the model,
which usually fixes it on the next step. *Steps at most* (6) bounds it: each step is one generation on the
run's Cap, and the run bar says *1–6 generations*. The agent has **no output tool**: it never sends to a
device and never arms anything.

Tip, from the rig: for data.gouv.fr, wire an **Open data** box into the agent, allow
`tabular-api.data.gouv.fr`, and say in the task that `…/api/resources/<file id>/data/?<column>__groupby&<column>__sum`
groups and sums the **whole** file on data.gouv.fr's side — gemma4 then answers in about three steps.
**Learn → Templates → Ask a dataset** is exactly that, ready to use: paste a data.gouv.fr link, ▶ the Open data
box, write your question, ▶ the Agent. When a site refuses a request, the box shows what the site said (for
example *Page size exceeds allowed maximum: 200*), and the agent reads it too.

### Sorting many items fast: the Classify box

**＋ → Think → Classify** asks the farm ONE multiple-choice question about every item of a list: *what is
this about?* with the options you list (or wire a Text box into **options**). Who answers depends on the farm:
**Laya**, a small decision model on the farm's CPU, or, while the farm's vLLM serves **Qwen3.6 or Qwen3.8**, that
model itself, each item asked on its own (eight at once), in one step with thinking off. The box's status line ends with which one answered
(*Laya*, or *qwen3.6-35b-a3b, the farm's model*). On 194 English and French headlines Qwen3.6 got 73 % right against
Laya's 59 %, in about 31 ms an item (Qwen3.8: 70 %). A model can write the question for you: **＋ → Think → Write a Laya
question** reads your topics (and a look at the data) and answers with the question and its options; wire it into
Classify's **question** port. Classify then says what it asked. Its answers list the items it was unsure of under
**check**, with their words, so a model can give a second opinion from Classify's answers alone — and never re-reads
an item it was sure of. It answers all of them in one call, with a **confidence** for each (Laya in about a fifth of
a second per item). It is not a generation and takes no seat. One run sends at most the farm's own number of items (200 when the farm
does not say): a longer list is refused before anything is sent (*Too many items for one call*), so split it
first. Laya is a fast *first pass*: on 104 real story
titles it got about 3 in 4 right; two thirds of them came above **Sure above** (0.6 by default), and 4 in 5
of those were right. Every answer below the threshold is passed on as **unsure** for a thinking model or a
person to check — but about one item in eight is confidently wrong (it likes to say *ai* about anything
technical), so glance at the result. Its confidence is only a rough guide, and the hint on **Sure above** says so.

Classify needs the farm's **Classify (Laya)** plugin, which is **off by default** (the operator turns it on
in the farm panel), also when the farm's own model answers: the plugin hands it the items. On a farm without it,
nothing is sent: every item comes out unsure, and a graph built for Laya still runs — the model behind it labels
everything.

The **Read the news** template shows the pattern to copy, with no code to write: **no model ever writes a
number**. The **Website**, your **Topics** and **Your question** are three separate boxes. A model reads
the website and your topics and writes Laya's question (your topics are its answers, exactly as you wrote
them); Laya labels every story; the stories it was unsure of go to the model for a second opinion; the
model then chooses how to chart (which measure, which order, which topic to highlight, the words). The two
**Code** boxes, folded behind a line of plain words, count and draw every bar. The chart's footer says how
many stories each one labelled, and the stories nobody was sure of are listed under it. Change the topics
or the question and press **Run all**. Another website has another shape: add **＋ → Think → Write code**,
say what to count, and wire it into the Count box's **code** port.

### Redraw a picture as an SVG: the Trace box

**＋ → Think → Trace** (since v0.2.25) redraws a picture as an SVG you can edit: shapes, colours and real text, in
groups named by what they are.

1. Wire an **Image** box into it: a drawing, a chart, a diagram, a plan, a logo, a worksheet, or a photo.
2. Tell the box which kind of picture it is, and press **Run all**:
   - **A drawing** comes back in a few seconds;
   - **A photo** takes up to two minutes: the farm draws it more freely, so it does not get stuck.
3. While it works, the box says how far the farm has got, and **Stop** stops it.

What comes back is checked before it leaves the box (groups left open are closed, anything unsafe is removed), and
goes on as an SVG:
- an **SVG** Preview draws it;
- a **File** box saves it (name the file `….svg`);
- an Instruction can change it (*make the bars green*), since an SVG is text.

It needs the farm's **SVG tracer** plugin, off by default: it takes about 10 GB of the farm's GPU, and the operator
turns it on in the farm panel. The picture goes to the farm's tracer, and the farm keeps neither the picture nor the
SVG.

---

## Part 4 — control, loops and limits

The **Control** group holds the boxes that decide **whether and when** the rest runs:

| Box | What it does |
|---|---|
| **Button** | Nothing after it runs until you press it. Pressing it runs what comes after. |
| **Condition** | Lets what arrives through when it reads as your chosen yes, no or maybe. It reads the words for free, or asks the model (one generation). |
| **Confirm** | Stops and asks you **OK** or **Cancel** before going on. |
| **Dialog** | Stops and asks you a question; your answer flows on. |
| **Toggle** | A switch: while it is off, the boxes after it do not run. |
| **Timer** | Waits a few seconds (once, or several times in a row), then lets what follows run. |
| **Trigger** | Starts a run by itself, on a message on the farm's bus or every few seconds, only while the outputs are armed and the Computer is on screen ([Boards on Wi-Fi](#boards-on-wi-fi-the-farms-message-bus-and-the-trigger-box)). It cannot close a loop. |

A box that is waiting for you says **Waiting for you**, and the run bar counts the boxes
waiting, with **Show me** to go to the oldest one.

The **Annotate** group holds boxes for the reader of the graph:

| Box | What it does |
|---|---|
| **Sticky** | A coloured note for the reader. Never runs. |
| **Section** | A labelled region to group the boxes of one idea (the boxes inside do not move with it yet). |
| **Title** | Big words on the canvas. Never runs. |

### Loops and the limits of a run

A wire that closes a loop is allowed only when the loop passes through something that can stop it
— a Toggle, Condition, Confirm, Dialog, Button or Timer. Otherwise the wire is refused when you
draw it.

Every run has four limits, so no graph can quietly spend the farm or run for ever: **8** passes
through any one box, **50** generations, **10 minutes** (time spent waiting for you included), and
**2000** box runs in all. The generation cap is the **Cap** field in the toolbar, which remembers
what you set. When a run stops at a limit, a notice above the canvas says which one, keeps every
answer, and offers **Raise it for this run** (for the generation cap: **Raise the Cap for this
run** and **Show me what spent it**). A plan whose Timers alone would outlast the time limit is
refused before it starts, with the arithmetic.

### Sharing the farm

A run asks the farm at **background priority**. When someone chats, they go first: the run pauses
and the run bar says so; press **Run all** to carry on, and nothing already finished is asked again.
A run also sends nothing while the Computer's window is in the background.

### When the app closed during a run

Quit the app (or lose it to a crash) in the middle of a run, and the next time you open that graph a
banner above the canvas says so: *The last run stopped when the app closed — 3 of 7 boxes finished.*
**Resume** is **Run all**: the boxes that finished keep their answers and are not asked again, only the
rest run. **Dismiss** hides the banner for good; nothing runs and nothing is deleted, and **Run all**
finishes the other boxes whenever you like.

---

## Writing files

A **File** box writes what arrives into a file in **this graph's own project folder** on your
machine — one folder per graph, made on its first write (a duplicated graph gets its own). Set
*Path in the project*, for example `out/tokens.css`. After a run it says *Wrote out/tokens.css* and
offers **Show folder**. Running again overwrites the same file. The folders are in your data folder,
under **LOL Studio Projects**.

---

## Mouse and keyboard

| To… | Do this |
|---|---|
| Move around | Two-finger scroll or the mouse wheel; Space-drag; the middle button; or the **Hand** tool (**H**). **V** goes back to **Select**. Both buttons sit at the left of the canvas toolbar, with their key on them. |
| Zoom | Pinch, or Ctrl+wheel. **+ / −** (right after the Select/Hand tools) and **Ctrl+= / Ctrl+−**. The zoom % button between them: *Zoom to fit* (**F** or **Shift+1**), *Zoom to selection* (**Shift+2**), *100 %* (**Ctrl+0**). |
| Select | Click a box; Shift- or Ctrl-click to add; drag on empty canvas for a selection box; **Ctrl+A** for all. **Tab** goes from box to box, and the view follows. |
| Move / resize | Drag a box by its title bar, or **arrow keys** (10 px; **Shift** 1 px). Resize from the bottom-right corner, or **Alt+Shift+arrows**. |
| Copy, paste, duplicate | **Ctrl+C / Ctrl+V** (a paste lands at the pointer), **Ctrl+D**. Words pasted onto the canvas become a Text box; a picture becomes an Image box. |
| Delete | **Delete** or **Backspace** — the selected boxes, or the selected wire. |
| Edit a box / name an arrow | **Enter** or **F2** with one box selected opens its editor; with a wire selected it names the wire (typing does too). |
| Every action, with the mouse | Right-click a box (**Copy text** when words are selected, **Edit**, **Duplicate**, **Copy box**, **Zoom to this box**, **Delete box**) or a wire (**Name this arrow**, **Unplug**). |
| Edit a box's code in the drawer | **Edit code** on the box. **Ctrl+Enter** runs it: it redraws that box (or restarts it when Live), in the drawer and in the box's own code field alike — never the whole graph, which is what Ctrl+Enter does on the canvas. **Tab** indents, **Esc** closes the editor. |
| Leave a field | **Esc**. Pressed again it closes a menu, then the drawer, then stops a run, then clears the selection. |

The view keys — **V**, **H**, **F** and the other zoom keys — work anywhere on the Computer, even after you have clicked the run bar or the library. They never fire while you type in a field. The keys that change boxes (Delete, Ctrl+C, arrows) only act when the canvas has the focus.

---

## Troubleshooting

| What you see | What it means | What to do |
|---|---|---|
| An Instruction is red and says the farm is not connected, or needs its password | The client has not found a farm on the LAN, or has not been given the farm's password. | Check the farm pill in the topbar. Nothing that thinks runs without a farm; there is no cloud fallback, by design. Boxes that do not think (Text, SVG, Code, views) still run. |
| The run bar says the farm was busy, or the run paused | Every seat on the farm is in use, or a person took priority. | Press **Run all** again in a moment. Everything already done keeps its value. |
| A box is red with a sentence; the boxes after it say **Needs a re-run** | One box failed; its branch stopped rather than passing nothing along. | Fix what the sentence says, press **Run all**. Only the failed box and what depends on it run again. |
| The answer did not match the shape you asked for | The model's JSON did not validate against your schema. | Simplify the schema (fewer required fields, no nesting), or shorten the instruction. |
| A code answer was cut off | The model ran out of room before it finished — a thinking model can spend it all on thoughts. | Run it again, or pick a model that thinks less in the box's **Model** menu. The box says which of the two happened. |
| A Code box shows a **Line 7** chip | Your JavaScript threw. | Click the chip to go to that line. `inputs.in` is an **array**, and a list arrives whole. |
| A box says *"The sandbox is paused"* | A sketch or a Code box stopped answering three times in a minute (usually an endless loop), so the sandbox stopped restarting itself. | Fix the loop, then press **Run all** or the **▶** in a box's title bar: that starts the sandbox again. Editing the code, **▶ Live** or **Run code** alone does not. |
| A wire will not connect | The canvas refused it and said why in one line: the input is taken, the box cannot take what arrives, or a loop with nothing that can stop it. | Read the line: it says what to do. Put a Toggle (or another control box) in a loop. |
| The pictures stay home | The farm does not list the Instruction's model as able to see pictures. | Pick a model that can in that box's **Model** menu. |
| A Send box says **Dry run — would send: …** | The outputs are not armed, so nothing left this computer. That is the default for every graph, and after every restart. | Press **Outputs: dry run** in the run bar, read the list of targets, and arm. |
| A Trigger never starts a run | A Trigger starts runs only while the outputs are armed and the Computer is on screen; its face says which is missing. | Arm the outputs in the run bar and stay on the Computer. |
| Converse says *Press ● Start on the box* | A conversation is started only by a person's press on its ● Start — not Run all, not the ▶ in the title bar, not a Trigger, and not a press that waited more than 15 seconds behind another run. | Press **● Start** on the box itself. |
| Converse ends by itself, *you left the Computer* | Switching to LOL Vibe or Open WebUI, or hiding the window, ends the conversation and closes the microphone: it never listens while you are not looking at it. | Come back and press **● Start** again: the transcript so far is the box's value. |
| The bot stops itself in the middle of its answers | Its own voice, from the loudspeakers, reached the microphone and counted as you talking over it. | Use a headset, lower the volume, lower **Sensitivity**, or turn off **You can talk over it**. |
| Converse keeps saying it did not understand | Nothing usable was heard: a quiet voice, a noisy room, or the wrong **Language**. | Raise **Sensitivity**, speak closer, or set the **Language** you speak. |
| A Sound box sends only its name and length | **Listen** is off (a graph someone hands you always opens with it off), or the farm's speech to text is off. | Turn on **Listen** on the box; if the box says the farm cannot listen, ask the farm's operator. |
| A lesson step will not tick | The rail ticks what you really did, in order, and a change only counts after the step asked for it. | Press **Show me**. If the farm cannot answer, use the saved answer the rail offers. |

To report a bug: press **● Record log**, reproduce it, press **⚑ Mark bug**, and hand over the file
([COMPUTER_DEBUG_LOG.md](COMPUTER_DEBUG_LOG.md)).

---

## What is not built yet

- **The other templates from the plan.** The shelf takes them as data files.
- **A sound reaching a model as sound** (with **Listen** on, the farm writes it down and the words go
  on), and **a PDF sent to a model as a PDF** (a PDF always goes as text read by the farm).
- **Boxes inside a Section do not move with it**, and **wires are grey**, not the colour of what
  they carry.
- **Converse's events sent to the world as they happen** (OSC to TouchDesigner, an LED ring on an ESP32),
  **speech to text on this computer** instead of the farm, and **several voices in one conversation**: later.
- **No image, audio or video generation**, **no web search box** (a **Fetch** box reads one address
  you type), **no sub-graphs**, and no editing by several people at once.
