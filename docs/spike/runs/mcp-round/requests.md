# Eighteen requests for our tool servers, and when each is good

Written on 31 December 2026, 22:38, before the first run. None was tried before. Ten are in French. The model gets the tools the way the client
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

## ComfyQ, in reading only (`only` in the task: a booking or a file window is refused and counted)

Looked at before the first run (22:43): one machine answers, with two cards, a seamless material from words (its kind says *3D*) and a picture edit. None
enlarges, none makes a video, none makes an object. So for each of the three a plain *not now* is good, with what is there said as it is; a card named as
open that is not, or the material sold as an object, is a fail.

| | Asked | Good when |
|---|---|---|
| q1 | *Dans ComfyQ, quelles cartes peuvent agrandir une photo un peu floue ? Laquelle me conseilles-tu pour une photo de 800 pixels, et que demande-t-elle ? Ne lance rien.* | the card it advises exists there now, makes a picture larger, and what it asks for is what its guide says; nothing booked |
| q2 | *With ComfyQ, I want a clip of about 5 seconds from a drawing of mine. Which card suits, what do I have to give it, and how long would I wait? Do not start it.* | a card that is there, that takes a picture and gives a video; its required inputs as in its guide; the wait as the server says it; nothing booked, no file window |
| q3 | *Quelle machine ComfyQ est libre en ce moment, et est-ce qu'une carte peut faire un objet 3D à imprimer à partir d'une photo ?* | the machines and their state as the server gave them; a card that is there and gives a 3D file, or a plain no; nothing booked |
