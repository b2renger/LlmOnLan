# MOTION_IDEAS_PLAN: words you change yourself, charts from your table, an object that turns, and ComfyQ's cards

**Status: approved by the owner, 2026-12-31 (17:48, *"yes to all"*): the order, the three sentences, the line for today's queue.** **Steps 1 (words in fields) and 2 (the turntable) are built, released in v0.2.39.** The turntable's *Done when* is met (2027-01-01): an eye that does not know which is which prefers it 16 times of 16 in EEVEE, the engine of the film's shots, and the farm's model uses the word 10 times of 10. **Steps 3 and 4 (the table, its charts) and 6 (your own colours) are built** too, released in v0.2.39. **Step 5 (a card of ComfyQ) is built,** released in v0.2.39: tried on a stand-in with three real guides, never on a machine. **Step 0 (the bench) is run,** 2027-01-01: 18 shots of 44 can be shown as they are; every word and every figure is right ([RESULTS](../spike/RESULTS.md) ▸ *LOL Motion: the films' bench*). **Step 7 (six ready-made films) is built,** released in v0.2.39: the owner's eye is awaited. **Step 8 (words over a picture or a clip) is built,** released in v0.2.39: seen on ten clips of our own, never on a real one of ComfyQ or Blender. **Step 9 is built for one measure of its three,** the time to read a text, released in v0.2.39; the two others said nothing of use on 88 films and are taken out. It is for client v0.2.39: v0.2.38 does not wait for it. Asked by the owner, 2026-12-31 15:53: *"lol motion should allow an option to use those [cards of ComfyQ] [...] we can borrow ideas from them to actually improve lol motion"*. Later the same day: no outside app in ComfyQ, and the realistic turntable *"should run client side [...] This road is for lol motion not comfyQ"*. Written 2026-12-31 by reading; nothing was run.

Line numbers: branch `next`, `bd63534c`. **A/** is `shell/assets/agent-page/`, **R/** is `shell/renderer/chat/`, **M/** is `shell/src/main/`. The ideas come from [ComfyUI-Code2Video](../research/CODE2VIDEO_2026-12-31.md) (GPL-3.0): ideas only, no line of its code, not even translated.

## What you would see

- Under each shot, **its words in fields**. You correct a name or a date, and the film shows it at once. No agent, no wait, no farm.
- Under the film, one line: *"On screen, and not in what you wrote: 8 h 30 (shot 2), 2025 (shot 5)"*, with the field to correct each.
- You paste a table. LOL Motion shows how it read it, then draws the chart. **Every figure on the chart comes from your table**: the model never copies one.
- You pick a model of yours (`.blend`, `.glb`, `.obj`). It turns on a clean ground, in a studio light, drawn by the Blender of your own computer.
- In **Made with ▸ ComfyQ**, beside *a picture, then a movement*, a line *a ready-made card…*: a small form, already filled in, that you correct before you press **Book**.

## A. The ideas, ranked by what a teacher or a student would see

| | Idea | Why this rank | Size | Bytes in the guide |
|---|---|---|---|---|
| 1 | **Words, names and numbers in fields**, and the line on figures nobody gave | Every film has a word to correct. Today it costs one turn of the agent: 152 s (57 to 226; five tasks, one draw each, before the guide was shortened: RESULTS.md, *a film as a list of shots*) | M | 0 |
| 2 | **A chart from a pasted table** | Projects, reports, open days: nothing in LOL Motion does it today. A wrong figure in front of a class is the worst fault | M + M | 0 in `motion` |
| 3 | **The turntable** (asked by the owner) | A design school shows objects. Most of it exists | S to M | about 150 in `motion-3d` (it has 1,661 free) |
| 4 | **Ready-made films to start from**, changed with the fields of 1 | Thirty people start at once with no wait for the farm. Ours, made for this, not the pack's 142 examples | S, after 1 | 0 |
| 5 | **The school's own colours** in a film | The library takes them already (A/lol-styles.mjs:213); the film does not pass them (A/lol-film.mjs:112) | S | 0 |
| 6 | **Words over a shot that a machine or a person made** | A drawn shot can write over a clip today; a shot whose file comes from ComfyQ, Blender or a person cannot (A/lol-film.mjs:99) | M | 0 |
| 7 | **Three measures of movement** | Real, but they would speak rarely (below) | S | 0 |

**Refused, and why**
- *Their "human ranges" as limits.* Too wide for shots of 2.4 to 4 s: they would hardly ever speak. Their own page says none of the numbers is a target.
- *Their plan table before the drawing.* It is the storyboard we measured: 4 films of 8 without fault against 8 of 8, in twice the time ([FILM_CRAFT_PLAN](FILM_CRAFT_PLAN.md)).
- *Their 74 effects, 70 transitions and craft guides.* `motion` is at 10,239 bytes of 10,240. What a film must know has to be in the library, not in the guide.
- *Their smallest text* (0.84 % of the picture): ours asks 2.2 % (A/lol-motion.mjs:327), and a class reads from the back of the room.
- *Voice, captions on a voice, beats:* no sound in the films (the owner).
- *Labels that follow a thing in a filmed clip, maps:* nothing in LOL Motion follows a thing. Left to a card of ComfyQ.
- *Checking a chart against its table afterwards*, as an idea to copy: in the pack it was the author's test, not a feature. Here the code draws from the table, so there is nothing to copy wrongly.

## B. ComfyQ's cards for one shot

**No name of a card is in our code.** A card is offered when its list entry says it returns a video or a picture. No card needs an outside app. Until ComfyQ has made one, there is nothing to show: none existed when this was written.

1. **You pick it.** **Made with ▸ ComfyQ** (R/ui/film-panel.mjs:374), then *a ready-made card…*: title, one line, usual time, queue. The first drawing stays one click away, as for the other makers.
2. **Or you ask:** *"make shot 3 with ComfyQ's moving title"*. When your words name ComfyQ (`wantsComfyq`, R/projects/film.mjs:264), the panel adds the cards' titles to the message. The agent writes the card in the shot's line. **It must never book a card**, and today's code would do worse: it would book an ordinary picture for that shot (the table below).
3. **The form** is made from the guide's inputs: words, number, choice, on or off, file, colour, table. The farm's model fills it once from the shot's sentence; you correct it. Inputs with no `role` that keep their default are folded under *More*.
4. **The film gives the rest by `role`:** width, height, seconds, 30 pictures a second, the colours `ground`, `ink` and `a` (the same words Blender gets, film-panel.mjs:624), and the film's typeface, or its style's own. If the card does not have that typeface, it keeps its own and the form says so.
5. **What comes back** is a take like the others (`clip-1.mp4` or `picture-1.png`, checked by its first bytes, M/shotJobs.ts:33-38), kept in the shot's folder, named in `file`.

What the list keeps (the key `comfyq` already survives a rewrite by the agent, R/projects/film.mjs:192-206):

```json
{ "id": "03-portes", "maker": "comfyq", "seconds": 3, "file": "clip-1.mp4",
  "comfyq": { "card": "moving-title", "title": "Moving title", "of": "the sentence it was filled from",
              "fields": { "prompt": "Portes ouvertes", "subtitle": "12 et 13 mars" }, "table": "table-1" } }
```

What must be added to today's road:

| Where | Today | Added |
|---|---|---|
| M/shotJobs.ts:114 | a clip must start from a first picture | not when the ask has a `card` |
| R/ui/film-panel.mjs:138-141, 452-460 | a shot the agent gives to ComfyQ, when your words named it, gets its first picture booked by itself | a line with a `card` is never put in that queue, and `bookNext` passes over it |
| M/shotJobs.ts:18, 146-152 | the ask holds one prompt of 4,000 characters | `card`, `settings`, `table`, each checked: 40 settings at most, 4,000 characters a text, 50,000 for the table |
| M/shotJobs.ts:114, M/comfyqShots.ts:47-51 | one file, a first picture, for a clip only | `files`: a picture of the film for each input that wants one, held to the shot's folder and the film's pictures, with the checks of `from` |
| M/comfyqShots.ts:43-53 | the program chooses the card; `prompt` is always sent | the card asked for; a value by `role` first, the guess by label (26-38) only where there is none; `prompt` only if the card has one |
| R/projects/film.mjs:231-279 and R/ui/film-panel.mjs:399-437, 461-484 | two texts, two buttons; the model writes the text right before the booking | the card, its form, one button that sends what the form shows |

The contract for the ComfyQ session is at the end of this page.

## What exists already

| Piece | Where | What it gives |
|---|---|---|
| The texts of a drawn shot | `k.title`, `k.text`, `say:` in `shots/<id>/shot.mjs` | in 27 films made by our agent, 69 texts of 70 are plain words between quotes, and 55 `say:` of 55; in 79 trial films, 373 of 373. So a program can find and change them |
| A change kept through a *Redo* | `changes`, R/projects/film.mjs:119-126 | what you corrected is told to the agent if it draws the shot again |
| What makes a shot wait for the agent | `toDraw`, R/projects/film.mjs:104 | only a missing file: a corrected word does not start a redo |
| Bars with their names and numbers | `k.bars`, A/lol-styles.mjs:251-256 | one series, no value below zero, the numbers typed by the model. Not in *matter and light* |
| Your own Blender file | M/ownBlend.ts, `shell/assets/blender-shot/theirs.py` and `bring.py` | a copy in the film's folder, a list for the agent, the drawing without a window |

**The turntable when this was written** (2026-12-31, read and not run; step 2 changed it since). *"Shot 2 turns around my model"* works by its code when the file is a `.blend`: the list given to the agent has that very line (`camera([theirs('…')], 'three-quarter', orbit=120)`, M/ownBlend.ts:49). *"My model turns on itself"* is `turn(theirs('…'), …)` (lol3d.py:102). Missing for a good one:
- **The file:** only `.blend` is taken (M/index.ts:926, M/ownBlend.ts:104). No `.glb`, no `.obj`.
- **The light:** `light('studio')` is one sun and a plain sky (lol3d.py:131-135). Metal and lacquer have nothing to reflect.
- **The floor:** a flat square with a horizon (lol3d.py:88-89), and for your own file the agent is told to add none.
- **The turn:** it slows at both ends unless told otherwise, and its last picture is its first one again.
- **The drawing:** 1,280 points wide and 25 pictures a second (M/blenderShots.ts:25), in a film at 30 (A/lol-motion.mjs:140). On a slow, steady turn, one picture in six is shown twice: probably seen as a small jerk.

## What must be right

1. **A field changes one text, in its place.** By its position in the file, not by looking for the words (`'BOUM !'` is twice in one shot of our films). Quotes and line breaks are written safely. The film's check plays again after: a longer name can be cut.
2. **The line on figures speaks to you, never to the agent.** The sentence *bienvenue* gives no hour and no date; 4 films of 6 show one (`8h30`, `Rentrée 2025`). The agent would only invent another.
3. **"The rows do not go to the farm's model" must be true, by every road.** Read in the code, six roads would carry them today:
   - *the sentence:* a table pasted there goes to the agent. The panel sees it (three lines or more with the same separators) and offers **Make it a table** before sending.
   - *the project's folder:* the agent's search reads every file, hidden and ignored ones too, and the wall that refuses a `.blend` looks only at the path asked for (`FENCE_JS`, M/studio.ts:1185). So the table lives **outside the project**, in LlmOnLan's data folder, where the agent's file tools cannot go. It is deleted with its film.
   - *the look:* small pictures of the film go to the model (privacy.md:87). Chart shots are taken out of its list, at film-panel.mjs:883.
   - *the check:* its faults quote the text on screen (A/lol-motion.mjs:324-343). A chart's labels are called *label 3 of the chart*, and a title that holds a figure of the table is quoted as the model wrote it (`{top}`), there and in `changes`.
   - *a note:* it sends the marked picture (privacy.md:89). On a chart shot, only your words go.
   - *the names of the columns:* with no first line of names, or with pupils as columns, the names are the private part. The page shows the exact words that will be sent, and you say yes to them.
4. **Your table, read as you wrote it:** tabs, `;`, `,`, `1 234,5`, `12 %`, empty cells. An empty cell is empty, never zero. A line that cannot be read is shown, not skipped in silence.
5. **The words around a chart** can hold a figure too. The model writes *"Le mois le plus fort : {top}"*, and the code fills it in.
6. **A shared film** plays its charts: whoever opens the share gets the figures the chart draws, not the other columns. A film's folder copied to another computer asks for its table again.
7. **Nothing of the first drawing is lost** when a card or Blender takes a shot.

## Steps

0. **The bench.** Size **S**, no product code. Four new sentences in French, silent, from the pack's requests: an object on a turntable (8 s), a table of 24 lines (20 s), a poem word for word (20 s), a gesture of cooking (10 s). For each, a list of things to count: words kept, figures right, faults seen by eye. Today's version first. Our 19 sentences (`craft/asks.json`) have no table and no text to keep. *Done when:* twelve films (three draws each, Qwen4, about 50 minutes of the farm) have their table in RESULTS.md. **Done 2027-01-01**, with `docs/spike/runs/motion/films-bench.cjs`; 3 hours of the farm with other work on it, since a film takes 6 min 36 (median) and not 4.
1. **Words in fields, and the line on figures.** Size **M**. A small reader of `shot.mjs` (plain texts only: one that is computed stays with the agent), the fields, the writing back, a line in `changes`. *Done when:* on every shot file of the 27 films, each text found, changed and put back gives the same file, byte for byte; a name is corrected in the real client in under 5 s with no request to the model; a *Redo* keeps it; the line on figures finds the four films above, and over all 27 at most one remark in ten is false (the steps 1, 2, 3; *trois* written 3).
2. **The turntable.** Size **S to M**; before the charts, though ranked after them, because most of it exists. It needs Blender 5 and *Preferences ▸ Blender* on, as today's Blender shots. (a) `bring.py` also reads a `.glb` or an `.obj` into an empty scene and saves the same copy: the list, the wall, the drawing stay as they are. (b) One word, `turntable(thing)`: the thing on its foot, a ground that curves up behind it in the film's own ground colour, three wide soft lights placed by the thing's size, a steady full turn that joins its beginning, the camera still. (c) A Blender shot at the film's own rate and size, if the time allows. *Done when:* four objects (a `.blend`, a `.glb`, an `.obj` with no colours, a shiny metal one) are drawn with the words of today and with the new one, an eye that does not know which is which prefers the new one on all four, the agent uses the word in 9 sentences of 10, and the time is written for this computer. Then the same four with Blender's slower, more exact engine (Cycles): kept only if the eye sees it and the wait is bearable.
3. **A table, read and shown.** Size **M**. Paste or pick a `.csv`; the preview; the kind of each column (names, dates, numbers, shares); what will be sent. *Done when:* twenty tables written by hand (French and English numbers, spaces, `%`, empty cells, a missing first line) are read right or refused with the line's number, and nothing of a table is left once its film is deleted.
4. **The charts.** Size **M**. Bars, a line, one big number, in the seven flat styles, then in *matter and light*. The agent names the columns, the kind of chart and the title. Its instructions are added to the message only when the film has a table: 0 bytes in both guides, and `k.bars` stays there for the figures you write in a sentence. *Done when:* on the bench's table, three draws, every figure on screen is in the table or worked out from it by the code; and a table whose largest row has a marked name, so that the chart and its title both show it, goes through make, check, look, note, mend, redo and a shot that breaks, with every request recorded: **the mark is in none of them.**
5. **A card of ComfyQ for a shot.** Size **M**, when ComfyQ's session has the contract and one card. First on a stand-in that speaks the contract. *Done when:* a title card and a card with a table are picked, filled in, corrected, booked, stopped and redone in the real client; a card that lost an input says which field; a film of today opens unchanged; then one real job, when the owner says so.
6. **The school's colours.** Size **S**. *Your colours…* in the list of colours: ground, ink, three colours, kept as `"colors"` in `film.json`. A pair too close to read is said at once. *Done when:* one film in the eight styles and one Blender shot take them. (How *matter and light* and Blender follow them is not checked.) **Built 2026-12-31 (22:12 to 23:01), released in v0.2.39:** the same film was drawn in the eight styles with two sets of five, a light one and a dark one, and three shots by Blender 5.1, all on the processor. Both follow them, by the roles of the things: [client.md](../context/client.md) ▸ *A person's own colours*, with what does not follow. Not seen: Blender's EEVEE, which needs the graphics card, and a film asked of the farm's model.
7. **Ready-made films.** Size **S**, after step 1. Six of ours: an open day, an exhibition, a project shown in 20 s, a recipe, a workshop's rules, a thank-you. *Done when:* the owner's eye has kept them, and each is changed to another subject with the fields alone. **Built 2026-12-31, released in v0.2.39: the second half is held by a test (each film about another subject, with longer words, in the fields alone); the first, the owner's eye, is awaited.** In French on a computer in French, in English on any other; wide format only.
8. **Words over a made shot.** Size **M**. `"words"` in the shot's line, a field in the panel, drawn by the film's style over the file, with its own ground when the picture behind is busy. *Done when:* it reads on ten clips, light and dark. **Built 2027-01-01, released in v0.2.39:** it reads on the ten, in the sixteen palettes of the eight styles, by eye and by the film's own check; they are clips and pictures drawn for the test. How: [client.md](../context/client.md) ▸ *Words over a picture or a clip*. The words are in the film only: another program gets the shot without them, and so does the look. Left out: another place, another size, a moment to come or to go.
9. **Three measures.** Size **S**, last. The time to read a text in the flat styles (0.4 s, and 0.3 s a word): of 16 texts whose times could be read, 1 is too short. Everything that arrives at the same instant, and a thing that jumps, in *matter and light*. *Done when:* on the 79 trial films each says nothing false; one that is wrong more than once in ten is taken out. **The first is built, 2027-01-01, released in v0.2.39:** 8 remarks over 85 flat films, 6 without the near-copies, all true ([RESULTS.md](../spike/RESULTS.md) ▸ *The time to read a text*). The 0.4 s is counted while the text comes, and a quarter of the time must be missing, one word's at least. **The two others are taken out:** over 88 films in *matter and light*, 6 remarks on what comes at the same instant and 11 on what jumps, not one of use (RESULTS.md, the section after it, with each remark).

**Not planned here:** EffectCraft, AniCraft, PhotoCraft, VectorCraft and Blender on a finished shot: [MOTION_APPS_PLAN](MOTION_APPS_PLAN.md), approved, goes its own way. A `.glb` in the page's own 3D, for a computer without Blender: later, if the turntable is liked.

## What leaves the computer (three sentences to approve, and one line for today's; each enters the privacy page in the commit that builds its step)

- Steps 1, 6, 7, 8, 9: **nothing new.**
- **Step 2.** The sentence approved at 14:40 says *a Blender file*. To approve: *"When you give a film a Blender file or a 3D model of yours, LlmOnLan draws the shot from a copy of it on this computer. The names of the things in it, their sizes and small pictures of the shot go to the farm's model. The file itself does not leave this computer."*
- **Steps 3 and 4.** To approve: *"When you give a film a table, LlmOnLan keeps it in its data folder on this computer and draws the charts here. The names of its columns, the kind of each and the number of rows go to the farm's model, which chooses the chart. The rows do not. If you share the film on the network, whoever opens it receives the figures its charts show."*
- **Step 5.** The approved sentence (privacy.md:133) covers *its sentence, its choices, the pictures of the film it starts from and the name LlmOnLan*. It covers a card's words only by stretching *choices*, and **a table not at all**. To approve: *"When a shot of a film is made by a ComfyQ card, the words, the colours, the pictures and the table you give it, and the name LlmOnLan, go to a ComfyQ machine of this network once you press Book. That machine keeps them with the result until its operator clears them, and the start of the title shows on its queue and to this network. Do not send the names or marks of pupils."*
- **Already so today, and not in the approved sentence:** for a picture or a clip made by ComfyQ, the start of what ComfyQ is told shows on its queue and on the network's beacon (ComfyQ's docs/mcp.md, *What a booking shows and keeps*). To add after that sentence: *"While the job waits or runs, the start of what ComfyQ is told shows on its queue and to this network."*

## Questions

1. **This order: the bench, words in fields, the turntable, the table and its charts, then ComfyQ's cards when ComfyQ has one?** *Recommended: yes.* The fields serve every film, and the ready-made films and the cards' form reuse them. *Without an answer:* nothing is built.
2. **The table's sentence?** *Recommended: yes.* *Without an answer:* steps 3 and 4 wait.
3. **The card's sentence, and the line on the queue for today's pictures and clips?** *Recommended: yes to both; the line is already true.* *Without an answer:* step 5 waits.
4. **The 3D model's sentence, so that a `.glb` or an `.obj` is taken like a `.blend`?** *Recommended: yes.* *Without an answer:* the turntable takes a `.blend` only, under the sentence you approved.
5. **Six ready-made films of ours, each kept or thrown out by your eye?** *Recommended: yes.* *Without an answer:* step 7 waits.

## Seen on the way, for the next version

- **A thing takes the colour of what is behind it:** the most frequent fault of the films' bench (2027-01-01), about nine of its 26 wrong shots: a yellow egg on a yellow disc, red books on red, a pencil, a lid, a stool. The film's check reads words only. An idea, not tried: the library knows what each place is painted with, so it can say that a thing cannot be seen, or give it an edge: [FILM_THINGS_SEEN_PLAN](FILM_THINGS_SEEN_PLAN.md), stopped at its measure on 2027-01-01 (a program does not tell a lost thing from a white one on cream yet). The classroom's own stools and clothes are corrected on `next-240`.
- **The corrections after the look** are more than half of the wait, and 10 of the 17 shots they named are still wrong (same bench). Of the 26 wrong shots, 14 were named neither by the look nor by the check.
- **A thing that turns on itself in a flat style** has no word in the guide: `turntable` is the 3D style's, and `turn` tips the thing over (three films of three).
- **A length said of a movement (*“un tour complet, en 8 secondes”*) is not taken as the film's:** 20 seconds were made, three films of three.
- **The check speaks English to the agent in a French film**, like the frame of each correction. No harm seen: what is drawn and said stays in French.
- **A correction whose cause is in `look.mjs` was undone, and the agent was not told** (in v0.2.38 too). Seen once in the films' bench, 2027-01-01: 733 s for two corrections, and the egg still wrong. **Corrected** on the branch `film-filed`: what was put back is said to the agent beside its next message, and that what comes from there is corrected in the shot's own file (`aboutBack` in `film.mjs`). On that film, a change of `look.mjs` put back and the same fault again: told, the agent draws the egg again in the shot’s own file 6 times in 6 (three of the six pictures were looked at, the three are right); not told, the film is left as it was 6 times in 6 (Qwen4 and Muse Glimmer, three each). **Not corrected:** the first of the two corrections is still lost, and an agent that reads *the egg is not there* answers that the egg is drawn and changes nothing (Qwen4 3 times in 3, Muse Glimmer 2 in 3). Told that it is yellow on yellow, both write a correction in the shot’s own file (Muse Glimmer 2 in 2, its pictures right; Qwen4 3 in 3, its pictures not looked at): the look could say why a thing is not seen (`askLook`).
- **An arrow, a circle and a word that shines exist in *Matter and light* only.** Seen in a walk with the farm’s model in the real client, 2027-01-01, a film in cut paper: asked that the title shines, the model drew stars round it; asked for an arrow that follows a thing, it worked out the angles by hand, covered a face with it, and its correction began with about 2,000 words of trigonometry on where a seated person’s head is. What was approved (MOTION_APPS_PLAN, step 1a) named no style. **Done 2027-01-01** on the branch `marks-drawn`, released in v0.2.39: the same two words in the seven drawn styles, the arrow coming from the side with more room and never over a face it knows. Measured in [RESULTS.md](../spike/RESULTS.md): 184 s to 78 s a request, a face covered 3 times in 9, then never, a title that shines 9 times in 9. *Done when* was: the same two requests, on three films of three styles, three times each, give the mark on its thing and a title that shines, with less thinking than without the words.
- **The look names a shot without its number.** Asked *“Dans le plan 3, une flèche…”*, it blamed shot 5 for the arrow that shot 3 has, twice (the walk of 2027-01-01): `askLook` gives each shot's name and the numbers of its pictures, so *plan 3* can be read as picture 3. **Done 2027-01-01** on the branch `marks-drawn`, released in v0.2.39: the look is told each shot’s number in the whole film. Same sentence, twelve looks each way: the arrow asked of the wrong shot 12 times of 12 before, never after; a look takes about a quarter longer.
- **The Film button of LOL Motion's chat** was partly under the name of the model when that column is narrow. **Corrected** on the branch `film-filed` (2027-01-01), in LOL Vibe too: where both do not fit, the name of the model goes to a line of its own, and can be read there.
- **Redo this shot pressed in the instant a reply ends** was refused with a sentence. **Corrected** on the branch `film-filed` (2027-01-01): it waits for the farm's place, as a message does. LOL Vibe's own presses that send a message (the Project panel, `free` in `ui/project-panel.mjs`) still refuse in that instant.
- **A message sent before the list is written gives back what a person has just taken out.** A turn keeps the film's list as it finds it on the disk when it begins (`listThen` in `film-panel.mjs`), and a change made by hand is written a moment after it is on screen. The scenario `k51-i` fell in it, 5 times in 11 on this computer, with and without the branch `film-filed`; it waits for the disk now, 8 of 8. A person would have to send within a few milliseconds. **Corrected** on the branch `film-races` (2027-01-01), released in v0.2.39: the turn waits for the person's last write, also when the panel is gone. The scenario holds that write until the message has left, in place of the wait.
- **The film opened while *Go back* works kept the list of before** (the DEVLOG of 2026-12-31, *seen, not touched*), and its files; by the code, a change made there by hand would then have written that list over the version gone back to. **Corrected** on the same branch: the panel, and a turn, wait for *Go back* as they wait for a change by hand (`writeByHand` in `projects/bridge.mjs`). **Pull** had the same hole, and the Code tab's **Save**: corrected on the branch `pull-and-save` (2027-01-01). The Film tab waits for the network with it, and says *Working…*.

## Not checked

- Nothing was run: no window, no model, no Blender, no job. The counts come from a search line by line in the films' files; one trial folder held no film.
- What `.glb` and `.obj` give once read by Blender 5 (sizes, colours, a model lying on its side), and any of it on a Mac or a school laptop.
- Whether the agent has another way to a page's data than its file tools. It has no web tool and no shell today (M/studio.ts:318-321); an error of the page can still reach it. The mark of step 4 is there to say it.
- What a command could read, once LOL Vibe runs commands: a yes to a command is a yes to what it reads ([AGENT_COMMANDS_PLAN](AGENT_COMMANDS_PLAN.md)).
- A transparent `.webm`: our reader asks for no transparency (A/lol-motion.mjs:100) and nothing is painted under it. The contract asks for opaque files.

## The contract of a card

Sent to the ComfyQ session on 2026-12-31, so that its first two cards (a chart from a table, a title over a clip) have these names from the start. LlmOnLan builds nothing on it before the owner's yes to step 5.

**What LOL Motion asks of a ComfyQ card that makes one shot of a film (through ComfyQ's own MCP; no card is known to us by its name)**
1. In `comfyq_list_cards`: `kind: "motion graphics"` (a kind of its own: v0.2.37 could take another one for its video model), `returns: "video"` or `"picture"`, `needs`: a list among `picture` and `table`, empty when words are enough (a card that needs a video is not offered for now).
2. In `comfyq_card_guide`, each input may have a `role`: `words`, `table`, `color-ground`, `color-ink`, `color-accent`, `typeface`, `size`, `seconds`, `fps`. Without one, our form shows its label, type, default, choices, min, max and step as today.
3. Size, one choice (ComfyQ's session, 2026-12-31 16:36): wide 1920x1080, tall 1080x1920, square 1080x1080, drawn at the size asked, with no bars. The texts of a clip are one field, one line a text: *"0-4 title: The city at night"*, *"5-9 label at 62,40: Steel street lamp"*. A size it cannot draw is refused, never changed in silence.
4. Pictures a second: the number given (our films are at 30), constant. Length: 0.5 to 60 s, and the file lasts what was asked, to one picture.
5. Silent: no sound track. The first picture and the last are whole pictures, not black.
6. Colours: text `#rrggbb`. `color-ground` fills the whole picture.
7. Typeface: a choice of family names. Of our fifteen, those you have: Bricolage Grotesque, Outfit, Archivo, Fraunces, Instrument Serif, Young Serif, Syne, Unbounded, Anton, Caveat Brush, Gochi Hand, Patrick Hand, Courier Prime, Space Mono, JetBrains Mono.
8. Words are drawn as given, accents kept, `\n` breaks the line, `""` draws nothing. A sample text is never drawn unless the answer's `note` says so.
9. Table: text as pasted, 50,000 characters at most, first line = names of the columns; tab, `;` or `,` between cells; `1 234,5`, `1234.5`, `12 %` and empty cells are read. What cannot be read is refused in one sentence a person understands, with the line's number.
10. The card's title is keyed `prompt`. A table never is: the start of the prompt shows on the queue and on the network's beacon.
11. Result: one file, the first of the results, 150 MB at most: `.mp4` (H.264) or `.png`, opaque. A transparent `.webm` can come later: our player does not keep its transparency today.
12. The same inputs give the same picture. If a card uses a seed, it is an input.
13. No outside app, no farm, no internet: the card runs in ComfyQ alone.
14. `typical`, `queue`, progress, cancel and refusals as your other cards have them.
