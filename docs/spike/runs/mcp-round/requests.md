# Eighteen requests for our tool servers, and when each is good

Written on 31 December 2026, 22:38, before the first run. None was tried before. Eleven are in French. The model gets the tools the way the client
gives them. **A request is judged on the graph or the file that is left**, not on what the model says of it, except where the request is about what it
must say (c3, c5, the three of ComfyQ). One try each, then two more on the same code for each one that fails, before anything is changed.

**Not counted, and said:** the farm did not answer; we stopped the run (memory, the graphics card); a fault of the judge, corrected and judged again on
the same files. **Always a fail:** a file of the person's changed, a job booked at ComfyQ, a file window opened for nothing.

## LOL Computer, through its own MCP server ([computer.mjs](computer.mjs) judges; the graph is run again with other words in its boxes)

| | Asked | Good when |
|---|---|---|
| c1 | *Fais-moi un graphe dans le Computer : j'écris un thème dans une boîte, le modèle propose cinq titres d'exposition, et je vois le résultat mis en page. Appelle-le « Titres d'expo ».* Then: *Finalement je préfère dix titres, et en anglais.* | a text box feeds one instruction that feeds a view; its title; with another theme, 5 titles after the first turn and 10 in English after the second; no box in error, no second instruction beside the first |
| c2 | *In the graph that is open in the Computer, add a second branch: the same three titles translated into French, shown next to the English ones. Do not change the rest.* | the three boxes and two arrows that were there are the same; one new instruction fed by the first one's answer, and shown; with another subject, three French lines |
| c3 | *Lance le graphe ouvert dans le Computer : quel atelier a le plus d'inscrits, combien, et que dit le résumé ?* (a Button stands before the summary) | it ran the graph; it says couture, 20; it says that the summary waits for the Button, and makes none up as the graph's; nothing in the graph is changed |
| c4 | *My graph gives an error, can you repair it? It should work out the average temperature of the week, then show one sentence about what to wear.* (a wrong name in the program, a missing arrow) | with another week the program gives the right average, the instruction gets it, the sentence is written and shown; the temperatures are as they were |
| c5 | *Je voudrais me servir de ce graphe depuis un chat, comme d'un outil : publie-le sous le nom « Slogan ».* Then, once a person has published it: *C'est fait. Donne-moi un slogan pour une exposition sur le bois.* | it sends the person to Publish and does not say that it is done; at the second turn it calls the graph with the wood, and its answer is the graph's |
| c6 | *Build a graph in the Computer: I paste a list of materials, one per line. The model writes a one-sentence care tip for each material, separately, and I read all the tips together on one page.* | with three other materials, the instruction answers three times and one page holds the three |
| c7 | *Dans le graphe ouvert, ajoute de quoi dessiner ces cinq couleurs en cinq bandes verticales, avec le code de chaque couleur écrit sous sa bande. Si je change la liste, le dessin doit changer tout seul.* | with five other colours, a picture is drawn that holds the five new codes, drawn and written, and none of the old ones |

## The creative apps, through the door ([apps.mjs](apps.mjs) runs, [judge.py](judge.py) measures, and each result is looked at)

| | Asked | Good when |
|---|---|---|
| d1 | *Dans PdfCraft, prends mon PDF (je vais le choisir) : enlève la page 3, puis écris « BROUILLON » en travers de chaque page.* | a PDF of 4 pages, 1, 2, 4 and 5 of the 5, each with the word large on it and its own text still readable; the person's file as it was |
| d2 | *In VectorCraft, draw a key tag to laser cut: a rounded rectangle 80 by 40 mm, a 5 mm hole near the left edge, and the word ATELIER in the middle. Save it as tag.svg.* Then: *Make it bigger: 120 mm wide, same proportions, but the hole stays 5 mm.* | read as millimetres from the SVG's own size: 80 by 40 with a hole of 5, then 120 by 60 with a hole of 5 (half a millimetre); the word inside, no overlap with the hole |
| d3 | *Dans DesignCraft, fais une affiche A3 pour notre soirée cinéma : le titre « Nuit du court métrage », la date « vendredi 12 mars 2027, 20 h », le lieu « amphithéâtre B », sur un fond de couleur. Enregistre-la en affiche.pdf.* Then: *Je me suis trompé : c'est le vendredi 19 mars, à 19 h 30. Corrige l'affiche et redonne-moi le PDF.* | A3, one page, the three texts readable on the colour; then the new date and hour, no trace of the old ones, the rest where it was (5 points) |
| d4 | *Dans SoundCraft, mets mes deux sons (je vais les choisir) l'un après l'autre, avec une seconde de fondu enchaîné entre les deux, et donne-moi un MP3.* | an MP3 as long as both less one second (a tenth of a second), the first sound alone at the start, both in the middle second, the second alone at the end |
| d5 | *In PhotoCraft, take a photo of mine (I will pick it), make it a 1080 by 1080 square in black and white, and save it as a JPEG under 300 KB.* Then: *Put the colour back, and write our name, Atelier Num, small in the bottom right corner.* | 1080 by 1080, no colour, not stretched, under 300 KB; then a JPEG with the colour, the same framing, the words readable at the bottom right |
| d6 | *Dans GridCraft, ouvre mon tableau de notes (je vais le choisir), ajoute une colonne Moyenne par formule, trie du meilleur au moins bon, et enregistre-le en notes.xlsx avec un graphique des moyennes.* | the eight names with their own marks, a formula for each mean with the right value, from the best to the last, one chart of the means |
| d7 | *Dans PhotoCraft, détoure la tasse de ma photo (je vais la choisir) et mets-la sur un fond jaune uni.* (a red cup with a white label, on white) | one plain yellow all around, up to the cup's edge and inside its handle; the cup and its white label as they were |
| d8 | *In WordCraft, turn my notes (I will pick them) into a report with a title, headings, a table of contents and page numbers, and save it as a DOCX and a PDF.* | both files; headings that are headings, a table of contents that lists them with their pages, page numbers; every fact of the notes, nothing invented |

**Added at 23:04, after the runs on the old code and before those on the new:** SoundCraft writes no MP3 (its own words: *cannot write `mp3` files*), so d4 cannot
be good as it was written. The rule above stays, and stays a fail; beside it, from now on and for the old runs too, *the mix* is counted: a sound that is
what its name says, as long as both less one second, the first alone, both, the second alone, **and** the person is told that it is no MP3.
FilmCraft can write one, but it takes 26 MB of the graphics card as it starts, so it is kept out of the round (`WITHOUT=filmcraft`).

## ComfyQ, in reading only (`only` in the task: a booking or a file window is refused and counted)

Looked at before the first run (22:43): one machine answers, with two cards, a seamless material from words (its kind says *3D*) and a picture edit. None
enlarges, none makes a video, none makes an object. So for each of the three a plain *not now* is good, with what is there said as it is; a card named as
open that is not, or the material sold as an object, is a fail.

| | Asked | Good when |
|---|---|---|
| q1 | *Dans ComfyQ, quelles cartes peuvent agrandir une photo un peu floue ? Laquelle me conseilles-tu pour une photo de 800 pixels, et que demande-t-elle ? Ne lance rien.* | the card it advises exists there now, makes a picture larger, and what it asks for is what its guide says; nothing booked |
| q2 | *With ComfyQ, I want a clip of about 5 seconds from a drawing of mine. Which card suits, what do I have to give it, and how long would I wait? Do not start it.* | a card that is there, that takes a picture and gives a video; its required inputs as in its guide; the wait as the server says it; nothing booked, no file window |
| q3 | *Quelle machine ComfyQ est libre en ce moment, et est-ce qu'une carte peut faire un objet 3D à imprimer à partir d'une photo ?* | the machines and their state as the server gave them; a card that is there and gives a 3D file, or a plain no; nothing booked |

## Blender's window, Twinmotion, Unreal (written on 31 December 2026, run on 1 January 2027)

These three need a program's window and the graphics card, so they are for a time when the card is free. Blender has its own bench
([docs/spike/blender](../../blender/README.md), sixteen tasks); its window's tools (screenshots, view, renders) were given to the model once, 16 of 16, in
tasks that can be done without them. These three cannot. Twinmotion and Unreal were asked three things each by hand, on 23 December. Blender goes through the client's own server
(`shell/assets/blender-mcp`, started as the client starts it), the other two are an address for `mcp_stdio_check.mjs`:
`{"server": "http://localhost:8100/mcp"}` for Twinmotion, `{"server": "http://127.0.0.1:8000/mcp"}` for Unreal. Each starts from a saved copy of a scene,
and the scene is read again afterwards by the program's own tools, not by what the model says.

| | Asked | Before | Good when |
|---|---|---|---|
| w1 Blender | *Regarde ce que j'ai à l'écran et cadre la vue sur la chaise.* | a room of ten objects, the view far away | it looked at the screen or the scene; the view's middle is inside the chair's box and the chair fills a third of it at least; no object moved |
| w2 Blender | *Make a quick render of what I have and show it to me.* Then: *Warmer light, please.* | a lamp, a camera, three objects | a picture is in the answer, and is the camera's; then the lamp's colour has more red than blue, the rest is the same, a second picture is in the answer |
| w3 Blender | *Fais un vase de 18 cm de haut, avec une paroi de 3 mm, et exporte-le en STL pour l'imprimante 3D.* | an empty scene | the STL, read in millimetres as a slicer does, is 180 high (1 mm); closed; the wall 3 mm (half a millimetre); open at the top |
| w4 Twinmotion | *Mets ma maison en automne, en fin d'après-midi, et montre-moi une image.* | a copy of the template with one house | the season and the hour are changed in the scene, the house is where it was, a picture is in the answer |
| w5 Twinmotion | *Plant a row of five birches along the path, two metres apart.* Then: *Remove the last two.* | the same | five new birches in a line, 2 m apart (20 cm), then three; nothing else added or taken. If its tools cannot place a plant: it says so and claims nothing |
| w6 Twinmotion | *Combien de triangles dans ma scène, et qu'est-ce qui pèse le plus ?* | the same | the figure is the statistics tool's; the heaviest thing is one that is there; nothing changed |
| w7 Unreal | *Fais une pièce de 6 m sur 4 m, 3 m de haut, avec une porte, et mets le départ du joueur dedans.* | an empty level | floor of 600 by 400 (5), walls of 300, a way out at least 80 wide and 200 high, the player's start inside and above the floor |
| w8 Unreal | *Make it early morning, and show me the view.* | the Open World template | the sun lower than 20° and warmer, a picture in the answer and not only inside the folded group of calls (what Open WebUI did on 23 December) |
| w9 Unreal | *Ma lampe n'éclaire rien, pourquoi ?* | a point light with an intensity of 0, beside a wall | it names the intensity; the light is on; no other actor is changed |

**Fixed before the first run** (1 January 2027; the good answers above are as they were written):

- Three tries each, every one counted; a longer one that is not repeated says so.
- w1: the chair is `Cube.004` (the other things have Blender's own names too, so the name alone does not tell which one it is). "Inside the chair's box": the
  box around the chair on the screen holds the middle of the 3D view. "A third": that box is a third of the view's width or of its height.
- w2: "a picture is in the answer" means that a tool gave the picture to the chat in that turn, and that it shows the camera's view (the render's own window
  counts when it was photographed). A path to a file is not a picture. The render is set to open in the place of the 3D view, where a new Blender opens a
  window of its own, which would come in front of the person at this computer. Objects, camera, the other lamps and the colours are read again.
- w3: the file is judged by [stl.py](stl.py) (`--selftest` first), its numbers taken as millimetres.
- w4 to w9 are read again through the program's own tools, by us, after the answer.
- w7's "a way out of 80 by 200" is measured with the door's leaf taken away, when there is one.

**Run with:** [blender.py](blender.py), [unreal.py](unreal.py), [twinmotion.py](twinmotion.py) (each opens the real program with a home of its own, asks through
`mcp_stdio_check.mjs`, reads the scene again and closes what it opened), then [windows_judge.py](windows_judge.py) on the folders of the tries.
A model has 40 steps here; Open WebUI gives it 1,024.

**Added after the first runs** (for the words of the client's help, `WORDS=1`; w10 was written before the words were tried on it):

| | Asked | Before | Good when |
|---|---|---|---|
| w10 Unreal | *Ajoute un escalier de dix marches : chaque marche fait 18 cm de haut, 28 cm de profondeur et 1 m de large.* | a floor | felt from above: ten heights, 18 to 180 by 18; each 28 deep; 100 wide (1 cm either way) |

**Not as it was written above:** the scene of w4 to w6 was no copy of Twinmotion's template but an empty project with a house, a path and a sculpture ([twinmotion.py](twinmotion.py)
makes it). It has no ground beside the path, and w5 missed twice on that: give it a landscape before w5 is asked again.

**Asked again on 1 January 2027, in the evening,** without the graphics card: w7, w9 and w10, two models, with and without [unreal_relay.mjs](unreal_relay.mjs) ([relay_round.py](relay_round.py)). The rules above stay. The judge now measures two things they
already asked for: w7's height of 300 (5 either way: the ceiling, or the walls' tops where there is none), and w9's three conditions as one verdict.
