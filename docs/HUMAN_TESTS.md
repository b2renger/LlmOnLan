# Human tests

Only what needs the owner's hands, eyes or machines: at most five open at a time, a few minutes each (the owner,
2026-12-04). Everything else is checked by the sessions: the unit suites, the client driven for real, a scratch farm
([TEST_AUTOMATION_PLAN](plans/TEST_AUTOMATION_PLAN.md)). The old list (168 tests, ids A1–Q7, cited by the DEVLOG and
the plans) is archived in [archive/HUMAN_TESTS_2026-12-04.md](archive/HUMAN_TESTS_2026-12-04.md). A test that is done
leaves this page for one line under *Done*; its steps stay in git history and the DEVLOG.

**Released:** client **v0.2.39** (Open WebUI 0.14.3, 2027-01-02) and Farm app **farm-v0.0.75** (2027-01-02). **T18 comes first: the tutorials, by their number; then T17, on your Mac.** T16 and T14 part F
are still to run, on these releases; T12 is the client's test on your other machines. A computer whose chat engine was
0.14.0 keeps it until you click *Check for chat-engine update*. A test here never needs a file of one computer: what it needs is published first (the owner, 2026-12-30).
Write what you saw under a test. After a test, put back any farm
setting you changed.

## Now

The open tests. What each needs is under its name; the header above says what is released.

### T18 The tutorials, one by one (2 to 5 min each, in any order, a few a day)
*Needs:* LlmOnLan v0.2.39 and a farm. On your Mac by VPN: `10.10.16.84` (T17, part A). **New in v0.2.39: 63 to 76** (63 is for Windows, 65 needs Blender 5, 67 a ComfyQ machine with one of its cards, 71 a Quest 3, 74 a camera, 76 VS Code; 68 and 69 need no farm). New in the version before: 57 to 62 (61 needs Blender 5 and a model of yours; 59 needs a camera, and the internet the first time: 15 to 45 MB; it needs no farm), and 51 to 56 (53 needs EffectCraft and AniCraft, 55 a ComfyQ machine, 56 Blender 5 with *Preferences ▸ Blender* on). New in v0.2.35: 48, 49 and 50 (48 needs a ComfyQ machine that answers through your VPN).
1. Open the tab **Docs**. *Open in a window* puts it beside the app and keeps it in front.
2. Do a tutorial as it is written, with its sentence (**Copy**).
3. Tell me its number and *works*, or what you saw: *"8 works. 12: no such button."* Also when a sentence is not clear, or a picture is not the right one.

*Expect:* each works as written. **Skip what your computer does not have:** 13 (Blender), 14 (Twinmotion or Unreal, Windows only), 15 (Home Assistant), and 8, 9, 11, 32, 48, 55 if no ComfyQ machine answers through your VPN.
**In v0.2.39: Show me and Ask (3 min, on your Mac).** *Show me* under five steps of your choice, two of them from the Docs' own window: the right tab comes, and the orange ring is around the right button. Then a question of yours, in French, as you would ask a colleague, and **Ask**: is it the right tutorial, and the right step?
**In 63 to 76,** what only you can say:
- **63, a command of the agent: on a Windows computer only.** On your Mac its switch is there and stays off, and says why. So nothing to do from home.
  Then on a Windows computer, in a project with a page, a style, two pictures and a folder `brouillons`: its first sentence. Expected: the whole command under the reply, **No** and **Run it**; after your yes, `rendu.zip` in the project, without `brouillons`; **History** has *Agent: after a command*, and just under it the version from before. Ask it again and say **No**: it goes on without it, or says it cannot.
  *Only you can say:* faced with that card, do you read the command, or do you press by habit? Which word on it is not clear?
- **64, words in fields** (your Mac, no farm needed once a film is there). Open a film, click a shot, and type over a word under **Words on screen**. Expected: the film stops on that shot with the new word, in a second or two; the word is still there after a change of style.
  Then, in a film that has one (ComfyQ needs the school's farm, Blender needs Blender on that computer), click a shot made by ComfyQ or by Blender, and type a title in its empty field, with a smaller line under it. Expected: both are over the picture, at the bottom left, and you read them without an effort; they stay when the picture is made again.
  *Only you can say:* is that title in the right place for your pictures? Is the line **On screen, and not in what you wrote** a help, or noise?
- **65, a model that turns** (needs Blender on that computer, and Preferences ▸ Blender on). A shot **3D, by Blender**, **A 3D file of mine…**, a `.glb` of yours, and the tutorial's sentence. Expected: in a few minutes the object turns once, whole, on a ground of the film's colour, and the end joins the beginning.
  *Only you can say:* is the light good enough to show the object to somebody else?
- **66, a chart from your table** (your Mac, 10 minutes). In a new film, **Give it a table…**: first the tutorial's table, then cells **copied straight from your own spreadsheet**. Expected: each column read for what it is, then a shot with bars, a line or one big number, whose every figure is yours. Change **Shown as**: it is drawn again at once.
  *Only you can say:* would you show that chart to a class? Is a column of yours read wrongly?
- **67, a title by a ComfyQ card** (needs a ComfyQ machine with one of these cards open; about 5 minutes and the queue). A shot, **Made with ▸ A picture or a clip, by ComfyQ**, then a card in **ComfyQ makes**. Expected: the form fills in from your sentence, nothing goes before **Book**, and the clip takes its place in the film. **It has never run on a real ComfyQ machine.**
  *Only you can say:* is the form clear, and is the title worth the wait beside one drawn by the film?
- **68, your school's colours** (your Mac, 5 minutes). Open a film, **Your colours…**, and give the five of the school's guide. Expected: the film is drawn again with them at once, in each style.
  *Only you can say:* is it still your school's look in the eight styles, *Neon* and *Two-ink print* among them?
- **69, a ready-made film** (your Mac, 10 minutes, no farm needed). Under **Or start from one of ours, and change its words**, press a picture, and type your own words in each shot. Expected: the film shows them at once, and no word of the example is left at the end. Its drawings stay as they are: **Redo this shot** changes them, and that needs the farm.
  *Only you can say:* which of the six would you really use? What subject is missing?
- **70, the agent's memory** (your Mac, 10 minutes). In a project of LOL Vibe, after ten messages or so, without closing LlmOnLan and without working in another project meanwhile (both empty the agent's memory), click the ring beside **Send**, then **Compact now**. Expected: in a minute or less, a line under the last reply with two figures, the second much smaller; **What it kept** opens the summary. Then ask for something you had said at the beginning, and for a change to the page. Expected: it knows, and changes the right file.
  *Only you can say:* is the summary what you would have kept? Do you understand the card without help, and did you see the ring before you were told of it?
- **71, a scene in your hands, with your Quest 3** (15 minutes, seated at a table; your Mac, the Quest 3, both on your home Wi-Fi; a farm for step 1 only). Nobody has seen this page in a headset yet: a program played the headset and its two hands here. In the headset's settings first: hand and body tracking is on (under *Movement tracking* or *Hands & body*, by version), and the setup of your room knows the table.
  1. LOL Vibe, a new project, the tutorial's first French sentence (**Copy**). Expected, in the **Preview**: a round wooden model of a stage, with a staircase, columns, trees and somebody in red. Drag the small column: it goes where you put it. Press the yellow button: another light. If your VPN keeps your Mac away from your own Wi-Fi, turn it off now: the farm has finished.
  2. **Share on the LAN**, on until the end (several addresses? the one of your Wi-Fi, not the VPN's). In the Quest's browser, type it, with `http://` and the number: the page says to trust it. Open `chrome://flags`, search `insecure`, type the address under *Insecure origins treated as secure*, press beside the field, *Enabled*, *Relaunch*. Open the address again, press the button for mixed reality, allow the hands and the spatial data, put the controllers down. Expected: your room in colour, and in a few seconds the model is on your table, with a soft shadow on the real wood.
  3. **One hand.** Pinch a tree, lift it, put it at the top of the stairs, then the white ball on the floor of the stage. Pinch the wooden edge and slide it all along the table. Expected: the piece you are about to take shines a little, follows your fingers, and stands up where you let it go. Then pass your other hand between your eyes and the model: it hides the model.
  4. **Two hands, a finger, a palm.** Pinch with both hands and pull them apart, then turn them: the model grows and turns. Push the yellow button with your index finger four times: morning, noon, evening, night. At night, hold your open palm above the front edge: the small lamps wake up and light the walls. Touch the person in red: a small jump. The green button puts everything back.
  5. Leave with the left hand's menu (palm towards you, pinch), and write down the line the page then says about the depth. Then take the address out of `chrome://flags`, and **Stop sharing**.
  *Only you can say:* does the pinch take the piece you wanted, at the first try? Does the shadow hold on the table, and does the model look as if it stood there? Does your hand hide it cleanly? Is it smooth when you move your head? Are the buttons easy to push, at the right place? Is it beautiful? Would a student start from it?
  *It stops before step 3:* the sentence the page or the browser shows, and the version of the browser (its menu ▸ Settings ▸ About). The second way is a cable and developer mode: [the guide](LOLVIBE_IDE_GUIDE.md) ▸ *A scene for a headset*.
- **73, your page without LlmOnLan** (your Mac; 15 minutes, and a download of 7 to 10 GB, once). Nobody has run an exported app with Ollama, nor on a Mac. Needs Node.js (nodejs.org, *LTS*) and Ollama (ollama.com).
  1. In LOL Vibe, a project whose page asks a graph with a photo (tutorial 37). **⋯** ▸ **Export as an app…**, leave **On the computer itself, with Ollama**, then **Choose where to put it…**: your Desktop. Expected: the folder opens.
  2. In the Terminal: `ollama pull gemma4:e4b`, and wait for its end. Close LlmOnLan.
  3. Double-click `start.command`. Expected: a window with an address, and your page in the browser. The Mac refuses? Write its words; the README has the other way.
  4. The same photo as in LlmOnLan. Expected: an answer, slow the first time. Write how many seconds the first and the second took.
  5. Quit Ollama and ask again. Expected: one sentence on the page that says to start it.
  *Only you can say:* is the answer of the small model good enough for a visitor? Could a student do steps 1 to 3 alone with the README? What stayed unclear?
- **75, a folder of your documents, and LOL Chat's notes** (your Mac, 30 minutes, a farm). Nobody has tried it on a Mac, nor on a real teacher's folder.
  1. In LOL Vibe, a project, **⋯** ▸ **Documents…** ▸ **Choose a folder…**: a course of yours, 20 to 100 files, with accents in some names. If macOS asks, allow the folder. Expected: a sheet with the right number of files. It speaks of links, and you have none there? Press **Read them**, and write the name of a file that is missing.
  2. **Read them**. Expected: a count that goes up; a scanned page takes some seconds. Open **The files**: each is *read*, or says why not.
  3. Ask three things that you know are in there, in your own words, and one that is not. Expected: the document named, its page for a PDF; for the last one, that it is not there.
  4. Change a sentence in a Word file, save, close Word, ask about it. Expected: the new sentence.
  5. **Documents…** ▸ **Forget this folder**, then **New chat** in the same project, and ask again. Expected: it has no documents any more. (In the chat of before, it can still repeat what it answered there.) Your folder is as it was.
  6. If you have a folder kept by OneDrive: steps 1 and 2 with it. Expected: the same. Write what you see if files are missing.
  7. In **LOL Computer**, a new graph: a *Text* box with a question on those documents, an *Agent* box, **Look in a folder…** on its face, the same folder, **Read them**, a wire between the two, ▶. Expected: the folder's name on the box, then the answer, with the document it comes from.
  8. In the list of graphs, press **Duplicate** on that graph, open the copy, ▶. Expected: it asks you to choose the folder, and does not answer.
  9. Press **Look in a folder…** on the first box ▸ **Forget this folder**. Expected: the box has no folder; the answer it gave is still there.
  10. In **LOL Chat**, a note with a date and a room that only you know (*Notes* ▸ **New Note**). If you have a knowledge base there (*Workspace* ▸ *Knowledge*), keep it in mind.
  11. Back in the project of LOL Vibe, **⋯** ▸ **Documents…**: tick **LOL Chat's notes and workspace**. Ask for the date of step 10, then something that is in your knowledge base. Expected: both right, and each answer names the note or the document.
  12. Ask *“Add a line to that note: bring an apron”*. Expected: it says that it can only read the note, and gives you the words to put in yourself. Open the note in LOL Chat: not a letter changed.
  13. Untick it, then **New chat** in the same project, and ask for the date again. Expected: it does not know it. In the chat of before, it can repeat the date that it gave there, and read nothing more in the note.
  *Only you can say:* are the answers right, and can you check them from what it names? Is the sheet clear about what goes where? Is one folder a project, or a box, enough?

**In 57 to 62,** what only you can say:
- **57, a note on the film's picture:** did the agent change what you had marked, and only that? A note it misread: write it down word for word. The line, the frame and *Correct these 2 shots* were walked by programs; no person has drawn a note yet.
- **58, Where is it?:** with a photo of yours, taken in ordinary light: a box around each thing you named, and the right count.
- **59, a hand, a body, an object:**
  - the camera's light goes on only after **● Start**, and is off within a second of **■ Stop**, of another tab, of another graph; coming back never turns it on;
  - the drawing follows the tip of your first finger, and the box says how many pictures a second;
  - *Look for: **Objects***, two cups of different colours, one taken away and put back elsewhere, eight times: the same number each time, or nearly (8 of 10 on our drawn film; nobody has tried with a real camera);
  - ten minutes on *Hands*, on the battery: at the end, no less than four fifths of the first number, and the laptop still usable.
- **60, matter and light:** does it play smoothly on your M1? Are the people simple enough? Would you show the film to somebody?
- **61, a Blender file of yours:** is it your model, whole and in its colours? Is your own file unchanged? Did the agent take the right thing by its name?
- **62, the files of a project:** on your Mac, with twenty photos of yours in a project with a page, its first sentence. Expected: a folder `photos`, the names in order, the page that still shows them all, and a line for each photo in the steps. Then **History**, the version before, **Go back to this version**: every photo is back under its old name. Open two of them. Did the agent do more than you asked?
- **Two tutorials have a new step:** 52, its step 2 (the film checks itself and corrects what it finds, before the farm looks), and 55, its step 6 (you name ComfyQ in the chat: the picture is asked for by itself, once, and never a clip).
- **In every style,** people are now simple figures with no face, and a third menu above the film changes the letters: do you like both, in the seven older styles too?

**In 51 to 56,** what only you can say:
- **52, the look:** is the shot better after its correction than before? In our test five of seven were, one was worse.
- **53, by hand:** do EffectCraft's and AniCraft's windows open on the shot, and does a save (Ctrl+S or Cmd+S) come back into the film within about five seconds? No session has opened them this way.
- **54, 3D:** does it play smoothly on your M1?
- **55, ComfyQ:** does the picture look like the film? No real machine has made a shot yet. Close LlmOnLan while a clip waits, open it two minutes later: the clip is in the film, booked once.
- **56, Blender:** no Blender window opens, the line counts the pictures; after **Stop**, Blender is gone from the Task Manager (on a Mac, the Activity Monitor).
- **A long script** of several pages in the first box: nothing is cut, and the list follows it to its end.
*Walked by the session on Windows, by real clicks, for the pictures* (DEVLOG 2026-12-30); on a Mac, by nobody yet. Not done to the end there: a picture, a video or a sound really made by ComfyQ (8, 9, 11, 32, 48: no job was booked), a voice (10, 43: no microphone), a push to GitHub (34), and a phone that opens a shared page (28).
- [ ] Done · Works: · Found:

### T17 The new release on your Mac, from home: apps, a film, an object, a page in front of a graph (20 min; each part stands alone)
*Needs:* your Mac with LlmOnLan and the VPN connected. Nothing from the PRO 6000's disk. Any one of parts B to F can be done alone.

**A. The update and the farm (3 min).**
1. Open LlmOnLan. It fetches **v0.2.39** by itself, or press *Preferences ▸ About & updates ▸ **Check for app updates*** (before v0.2.37: *Startup & updates*), then **Restart & install update**.
   *About* says 0.2.39. If it doesn't update: `LlmOnLan-0.2.39-mac-arm64.dmg` from the [release page](https://github.com/b2renger/LlmOnLan/releases/latest); your data stays. A Mac refuses it the first time, because the app is not signed:
   try to open it once, then *System Settings ▸ Privacy & Security ▸ **Open Anyway***.
2. A farm doesn't announce itself through a VPN, so its address is typed once: *Preferences ▸ Servers ▸ Add by address*: **`10.10.16.84`** ▸ **Add**, then
   choose it. (It is the Spark that serves Qwen4. The PRO 6000's farm, `10.10.17.145`, answers once its Farm app is open.) The pill at the top turns green with its name, and a chat answers.

**B. The creative apps (5 min).** With the ArtCraft Launcher on the Mac, install **VectorCraft**, open it once, close it.
1. *Preferences ▸ Creative apps*: VectorCraft is listed among this computer's apps. Switch it on, **Test connection**: ✓.
2. A new chat in **LOL Chat** (Open WebUI): *"Dessine-moi une affiche A4 vectorielle pour les portes ouvertes de l'école, avec un grand titre et trois formes géométriques."* The picture
   shows in the answer, with a link to the file.
3. If you install FilmCraft, GridCraft, SoundCraft or PDFCraft: their row says that their command-line tool is missing, with the line to paste in Terminal.
   *Each of the thirteen answered this test on a Mac rented from GitHub, on 2026-12-30, with no Launcher there. If yours does not, look in the Launcher's settings for a switch about AI agents:
   on Windows the apps answer without it, on a Mac I don't know. Tell me the words you see.*

**C. A film (4 min).** The tab **LOL Motion**. If it offers to install the coding agent, accept (about 120 MB, once). Write *"Une étudiante arrive pour son premier jour dans notre école de design : elle hésite devant la porte, puis elle entre."*,
choose *Cut paper* and 20 seconds, **Make the film**. After two to five minutes the shots are in the list: **Play**. Then open one shot, write *"Plus près d’elle, avec une écharpe jaune."* in *What to change*, **Redo this shot**: that shot alone changes. **Make the film (.mp4)**, then **Save**.

**D. An object to print (2 min).** A new project chat: *"Un pot à crayons hexagonal de 10 cm de haut, avec trois compartiments, à imprimer en 3D."* It turns in the Preview when you
drag it; its button saves an STL that your slicer opens.

**E. A page in front of a graph (4 min).** Another project chat, then the panel's **⋯ ▸ Use the Computer** (on). Ask: *"Dans le Computer, fais un graphe qui reçoit le nom d'un lieu et propose
trois ambiances sonores pour ce lieu, lance-le pour vérifier, puis fais une page où j'écris le lieu et qui montre les trois ambiances."* Then **LOL Computer** ▸ **Publish** ▸ tick **Published**, and
nothing else. Back in LOL Vibe, write a place in the page, press its button, **Allow**: three answers in under 10 s. In the Computer, open another graph, then this one again: each box
still shows what it showed.

**F. A picture changed by ComfyQ, in the chat (3 min; only if a ComfyQ machine answers through your VPN).** A new chat in **LOL Chat**, **+** ▸ switch on **Image** and **ComfyQ**. *"Une aquarelle d'un
phare au bord de la mer"*, then *"maintenant, le même phare de nuit"*: the second message changes the first picture by itself, with no question about how.

*Expect:* each as written. **Tell me, for each part, *works* or what you saw**; an odd or English word in an answer is the model, not the app. And whether you would show the film to somebody. *Walked by the
session on Windows with these kinds of sentences* (DEVLOG 2026-12-30): a film in LOL Motion in 97 s in the client, 75 s to 8 min 44 s on the bench; the graph and its page in 53 to 60 s; nine objects of ten right at the first answer, the tenth after one *Try to fix the errors*; the picture changed at once in 11 chats of 12.
- [ ] Done · Found: 2026-12-31 (01:53), the owner: **EffectCraft, Blender and ComfyQ from the chat work** (parts B and F, and Blender beside them), and **LOL Motion works** (part C) *"even if it didn't held up to what I was hoping for"*: [FILM_CRAFT_PLAN](plans/FILM_CRAFT_PLAN.md). Which computer, they did not say. Still to run: A (the update), D (an object to print), E (a page in front of a graph).

### T19 Muse Glimmer on spark-2cb5, in place of Mistral 5 Nano (10 min, from your Mac by VPN)

**Ready** (2026-12-31 17:43: it serves, and answered five questions). Glimmer there: 1 or 2 people at once, and not people under 18 (its licence).
1. *Preferences ▸ Servers*, choose spark-2cb5 (by VPN: `10.10.16.218`). Expected: the farm's model is Muse Glimmer 1.5.
2. In **LOL Vibe**, ask for something you have already asked of Nano: a page, a sketch, a small game. Then ask for one change.
3. In **LOL Chat**, a question in French, and a picture to describe.

What only you can say: is it better than Nano for code, and is its French good enough? To go back to Nano, tell me: its file and its engine are still on the Spark.

### T14 The PRO 6000's farm on farm-v0.0.75: the gate one computer cannot fill (3 min); an old document and your model's name, if you want them

**Part F, first (3 min, the PRO 6000, a quiet hour),** on the released **farm-v0.0.72** (2026-12-30). It is
farm-v0.0.71 with a repair (a chat could be told that the model server was not answering when it was) and *Plan capacity*'s measured figure for this card, and it holds what
farm-v0.0.71 brought to farm-v0.0.70: among others, three changes of review 2026-12-24 (M4, L10, L14): one computer may have at most
256 MB of requests being read at once, and a request that stops arriving for 10 s is dropped (before, eight idle uploads
from one laptop refused everyone's chat for five minutes); the farm's refusal of a second ComfyQ job from one computer
says *"cancel it where you started it"*, not *"write cancel"*; a ComfyQ machine is asked for its job list once every
2 s, not at every poll of every job. Nothing a person does changes. **Checked** (DEVLOG 2026-12-24 and 29): the farm's
suite 362 on both Nodes (each new test fails without its change); the client's release check with farm-v0.0.71's own
packed files as the second farm passed on Open WebUI 0.14.3.
1. If the Farm app's window does not say *v0.0.72*, take the update it offers, or `LlmOnLan-Farm-Setup-0.0.72.exe` from
   the release page (unsigned: *More info ▸ Run anyway*). The farm comes back on the engine it had.
2. A chat in Open WebUI and one in LOL Vibe answer; a photo attached in Open WebUI is described.
*Expect:* the two. A step that fails: say which; your farm goes back with `LlmOnLan-Farm-Setup-0.0.70.exe` from the
release page.
- [ ] Done · Found:

**Part C's step 3 (1 min):** on a laptop, ask Open WebUI something only a document you indexed before your farm left
farm-v0.0.65 answers. It finds it: the old index stays valid (the vectors are identical; DEVLOG 2026-12-18).
- [ ] Done · Found:

**Part A's step 5, your model's name (a quiet hour: it needs vLLM or llama.cpp, and while Basalt serves the panel has
no name field):** **Serve with vLLM**, then the panel ▸ **Access** ▸ **Name chats use**: type `Atelier`, **Apply
changes**. Open WebUI restarts by itself (about 12 s), and its picker still shows the model itself (*Qwen3.6 35B-A3B ·
NVFP4* on vLLM, your rule of 2026-12-18): `Atelier` is only the name chats are bound to. Put `assistant` back, **Apply
changes**, then **Serve with Basalt**.
- [ ] Done · Found:

### T13 A 3D scene, a deck and a Computer box in LOL Vibe (6 min); part B, the pill on your Mac (1 min); part D, LOL Vibe, calmer (2 min)
**Where it stands (2026-12-29):** every step was walked by a session on 2026-12-23. What it found was fixed and
released. **Left for you:**
- part A: how the scene and the deck look, and step 3's share opened on a phone;
- part B: the pill on your Mac;
- part D: what still feels heavy in LOL Vibe, and whatever felt hidden (it was T11).

*Needs:* the released client **v0.2.39** on your laptop: LlmOnLan updates itself (or *Check for app updates*), and
*About* says 0.2.39. Your farm; a phone or a second computer on the same network for step 3.
1. LOL Vibe, a new project chat: *"une scène 3D : un système solaire qu'on fait tourner à la souris"*. Open the
   **Preview**: the scene draws and turns when you drag. three.js is now in the project, under `vendor/three/` (put
   there by LlmOnLan the first time the Preview opened the page): **Files ▾** lists it once the page has loaded.
2. In the same chat: *"ajoute une lune autour de la Terre"*. The Preview draws again, with the moon.
3. The share button beside the project's name (an icon: pointed at, its tip begins *Let anyone on this network open the page*), then open the address it shows on the
   phone or the other computer: the same scene draws there, nothing taken from the internet.
4. A new project chat: *"un diaporama de 6 diapositives sur le cycle de l'eau pour ma classe de CM2"*. The Preview's
   size menu ▸ **Projector**: one slide fills it; → and ← move (click the slide first); **F** is full screen. Then the
   browser's print (from the shared address, or the page opened in a browser): one slide a page.
5. Back in step 1's chat: *"make this scene work as a box in the Computer"*. The agent writes a second file (such as
   `computer/scene.js`) and leaves the page alone. In the Computer: **＋ ▸ three.js scene**, **Edit code** on the box,
   paste that file, press the box's ▶: the solar system draws; **▶ Live** turns it with the mouse (Esc gives it back).
*Expect:* each as written, and no *Try to fix the errors* under the replies. Tell me how the scene and the deck look,
and whether the box did what step 5 says: the agent wrote them all (the skills `threejs`, `slides` and `computer-box`;
RESULTS ▸ their benches). **Not in this test:** the `devices` skill (Arduino and ESP32 sketches): *untested on a
board*, by the owner's word of 2026-12-14 (the focus is the digital part); it ships marked so, since v0.2.29.
**Walked by the session, 2026-12-23 09:29–09:37, on `0.2.30+n44b`** (your words of 09:07; DEVLOG): steps 1, 2, 3 and 5 as
written (the scene in 21 s and turning when dragged; the shared address serves three.js from this computer; the box
drawn, ▶ Live turns it); step 4's slides, *Projector*, a click and → ← and the print (6 pages) as written, but **F does
nothing in the Preview** (its frame does not allow full screen): **fixed in 0.2.30+d1223a**, checked on this
computer's client (F fills the screen with the slide; your keyboard's Esc leaves it). Left for you: how the scene and
the deck look, and the share on a phone.

**Part B, the pill on your Mac (1 min):** the fix for *"the pill says No server orange, but
I can talk with qwen4"* (2026-12-17), released in v0.2.30. The Mac updates itself; *About* says 0.2.39. Open it on the office Wi-Fi.
1. The pill at the top names the PRO 6000's farm (not *No server*) within a few seconds.
2. The farm's panel counts **1** client (or one more than before) and lists the Mac; *1 of 48 seats in use* while you chat (the PRO 6000's 48).
*Expect:* both. Checked before the tag on this PC (the release check, `--endpoint-only`: the farm counted the client
at once), but not with the farm on another subnet than the laptop, as yours was: only your Mac shows that.
If what you meant by *"the pill information is often truncated"* was the pill's own line on the Mac, a screenshot tells me.
- [ ] Done · Found:

**Part D, LOL Vibe, calmer (2 min; T11 until 2026-12-30):** while you do the steps above. The chip at the top right names the model with a
green dot; the line under a reply says what it does (*Thinking*, *Editing `index.html`*, *Checking the page*); **Schedule…** and
**Skills…** are in the panel's **⋯**, the files in **Files ▾**, the two picture choices in the **+** beside the message box. Each was
seen by the session on 2026-12-23. Only you can say what still feels heavy, and **whatever felt hidden**.
- [ ] Done · Found:

### T16 A photo of yours in an Open WebUI chat, edited by ComfyQ (3 min, this computer)
*Needs:* the released client **v0.2.39** (2027-01-02). Since v0.2.31 it has the review of 2026-12-24: a picture job
the farm loses track of for a minute is cancelled and said (it locked the computer out of ComfyQ for an hour), no
picture leaves for a job that is refused, LOL Vibe's Generate counts the jobs ahead and keeps nothing of a chat you
delete, *Go ahead* and *Try to fix* stay the agent's with Generate on, an upload the farm turns away is tried again,
and an exported chat keeps its ComfyQ video (the review's list). Also: the PRO 6000's farm (its ComfyQ is on),
ComfyQ's AN-A6000 up. (Yours to delete, left by a failed engine download of 2026-11-25:
`%TEMP%\lol-sidecar-13748-1795594798908.tar.gz`, 254 MB.)
1. An Open WebUI chat on Qwen4: the **+** beside the message box ▸ switch on **Image** (it stays on for that chat).
2. Attach a photo of yours and ask *"make the sky a sunset, keep everything else"*: after a minute or two, the edited
   picture in the answer (FLUX.3 Klein edit, about 70 s plus any queue).
3. Ask *"now make it black and white"*: the last result changes again.
4. Ask *"make a new picture: a red bicycle on a white background"*: a new picture (Krea 2 Turbo, about 40 s).
5. In LOL Vibe: **Generate**, a model's number, then a prompt; while its reply says *Waiting* or *Running*, delete that
   chat. On ComfyQ's page the job leaves the queue; a new booking from another chat is taken.
*Expect:* your photo kept, only what you asked changed. Say what the model wrote and how long it took. Walked by the
session on a drawn landscape through this page (2026-12-23 14:57–15:00: the sky orange, the sun and field kept).
- [ ] Done · Found:

### T12 v0.2.39 on your other machines: the app, then the chat engine 0.14.3 (10 min a machine)
*Needs:* a computer whose chat engine is still v0.14.0 (installed as v0.2.30 or before), with chats you know (one with a
regenerated answer, one with a file), and one computer with no LlmOnLan, both on the office network with the PRO 6000's
farm. **One way:** once Open WebUI 0.14.3 has opened a data folder, 0.14.0 cannot open it again. The client keeps a copy
of the old database beside it (`webui.db.before-owui-0.14.3`), but nothing puts it back by itself.
1. **The update:** the app updates itself to v0.2.39 (or *Preferences ▸ About & updates ▸ Check for app updates*; before v0.2.37, *Startup & updates*). After its
   restart, *About* says v0.2.39 and the chat engine still says **v0.14.0**: the app never changes it by itself.
2. *About ▸ **Check for chat-engine update***: *v0.14.3 available — downloading…*, then **Restart to apply**. Wait for
   Open WebUI (longer this once: it converts the folder). Open your three old chats and ask a new question.
3. **The new things:**
   - T16 (a photo edited through **+ ▸ Image**);
   - on a computer with Twinmotion or Unreal 5.9, its switch in *Preferences ▸ Creative apps* and **Test
     connection**.
4. **The fresh install:** on the computer with no LlmOnLan, install `LlmOnLan-Setup-0.2.39-windows-x64.exe` (or the Mac
   or Linux one). It downloads Open WebUI 0.14.3 by itself; then a chat answers.

*Expect:* 1–4 as written; every old chat there with its branches and file. Say which machine, which system, and how
long step 2's first start took. Checked by the session before the tag: the release check on v0.2.32's packed client with
0.14.3 (DEVLOG 2026-12-29); with 0.14.0 it last passed on the same code (night n° 46). Folds in the old T12's step 2 (old
chats after an engine update).
- [ ] Done · Found:

## Done

- **2026-12-23:** **T15** walked by the session (15:02–15:09) on the installed `0.2.30+d1223e`, your Twinmotion 2026 (its MCP
  server 5.8.4) and your UE 5.9 project, each tool switched on alone in its chat and seen on screen first:
  - *Test connection*: both ✓.
  - **Twinmotion:** the scene's statistics read; the time set to 16:50, sunset (its first call refused HH:MM-less,
    corrected by the model); its *CaptureView* picture shown in the answer, in a *View Result* block (and a 1920×1080
    PNG written to `Documents\scene_sunset.png`).
  - **Unreal:** the level's actors listed; a viewport screenshot taken (1526×862), **shown only inside the collapsed
    *Explored* group** (open it to see; the model saw and described it); a point light added 500 units above the
    PlayerStart.
  - **Part C**, a picture edited by ComfyQ through the *Image* switch: the sky turned orange, the sun and field kept.
    Your own run of part C still says what a real photo gives.
- **2026-12-23:** **T10** a skill off and on, run by the session on `0.2.30+n44b` (your words of 09:07): eight skills
  listed; *shader-art* off, then *"shader-art is off: the next message in any chat goes without it"* and the agent still
  answered; on again, *"shader-art is on"*.
- **2026-12-23:** **T13 part C** (the pill's panel, the models' real names, LOL Vibe's Generate, ComfyQ in Open WebUI)
  walked by the session on `0.2.30+n44b`; what it found was fixed and released in v0.2.31, except a picture shown
  twice, which your word of 12-23 keeps.
- **2026-12-23:** **T14 part E** passed (your *"T14 part E is a pass"*; farm-v0.0.69). **T14 part A**, steps 1–4 and 6,
  walked by the session on farm-v0.0.69; the note step 3 saved in your Open WebUI, *"Résumés — cycle-eau-cm2.pdf &
  bauhaus-histoire.pdf"*, is yours to delete.
- **2026-12-22:** **T14 part D** passed (your *"T14 part D is a pass"*; farm-v0.0.68). Part C's steps 1 and 2 happened
  when the PRO 6000 took the 0.0.67 code with it.
- **2026-12-18:** **T14 part B** run by a session over SSH: both Sparks set up and serving Basalt (69 and 68 tok/s for
  one person, the picture read), then back on their engines.
- **2026-12-10:** **T8** v0.2.28 arrived (*"I installed the updates"*; About: v0.2.28, Open WebUI still 0.13.3 until the
  click, as designed). farm-v0.0.63 on the PRO 6000, your install, read by the session (above).
- **2026-12-09**, on the test builds 0.2.27+n30.2–n30.4: **T6** a page's errors and **Try to fix the errors**: OK
  (*"Ok it works as expected"*; your question about its *"reaches outside this computer"* note found a false alarm, a web
  font or stylesheet set it, fixed the same day). **T7** your debug panel again (no max-tokens stop, no meter in a
  project chat): OK. **T9** the Preview at a phone's size: OK (*"works as expected"*).
- **2026-12-09**, on the test build 0.2.27+n30: **T3** pictures with the message, Shift into the project: OK.
  **T1** the Trace box draws a picture as an SVG: OK once the farm started again with the tracer's switch on (on
  2026-12-08 it had been switched on but never started: no room on the GPU).
- **2026-12-08:** **T5** v0.2.27 arrived by itself and opened, Creative coding's sketch drew: OK. **T2** "Your reply is
  ready" brings LlmOnLan forward: OK. **T4** the Spark (farm-v0.0.62) serves Qwen3.6 with vLLM: OK. The PRO 6000 on
  farm-v0.0.62, your install, checked by the session (a chat in 383 ms, a scanned page read right).
- **2026-12-07:** the PRO 6000 on farm-v0.0.60, by the session on your go. **2026-12-04:** farm-v0.0.59 (Ollama 0.33.0
  → 0.40.21, all 10 models kept); client v0.2.25 on your laptop.

## Later: only with people or machines a session does not have

One line each, with the archive's ids; the steps are in the archive, and a session writes the test here, short, when
its time comes. The rest of the archive is checked by the suites or goes to the sessions
([TEST_AUTOMATION_PLAN](plans/TEST_AUTOMATION_PLAN.md) ▸ *The triage*).
- **How fast a Windows laptop with Intel's graphics sees, and draws a film's 3D shots** (10 min, only if one is at hand; done on a MacBook M1 on 2026-12-30: RESULTS ▸ *Seeing in our own window*). Copy
  `C:\Users\ateliernum\Documents\code\LlmOnLan\shell\dist\LlmOnLan-vision-test.zip` (146 MB) to an ordinary student laptop, unzip it, double-click
  `test.html` (Edge or Chrome), **Start the test**, wait about 2 minutes, **Copy**, and send me the text. Then double-click
  `films-3d.html`, **Commencer**: six small films play for about a minute; copy the lines at the end and send them too. Both use pictures of their own: no camera, nothing installed, nothing sent.
- A class: 10 or more laptops on one farm, students' judgement of Plan first (J4, J16 steps 6–7, F11, G14).
- Mac and Linux: install, first start, update, the Mac's prompts, a Mac farm (E1–E4, C8, N5).
- A fresh or second Windows laptop: first start offline, behind a proxy, a download cut, a USB stick pulled (B1,
  B3–B6, C6, A23).
- Two laptops or another network: seats between people, a share opened elsewhere, another subnet, Wi-Fi roaming, a
  room with two farms (D1, D2, D6–D10, D12, D15; A28 on a Mac: on Windows the release check runs it whole).
- **Boards (Arduino, ESP32): not now** (the owner, 2026-12-14: untested on a board until the owner says; the
  `devices` skill's sketches, `docs/examples/arduino`, Send and Receive by USB and over the bus).
- Devices: a microphone (quiet and noisy rooms, French), a camera, speakers, a DMX light, a board on USB and on Wi-Fi,
  the browser's microphone prompt (A18, A19, A21, F1, F2, F4–F10).
- Home Assistant on the office Green (H1–H4).
- The Spark: the AppImage, vLLM, llama.cpp, Model storage, a reboot (L1–L4, M2).
- Other machines: the 4070 and 4080 cards, a PC with no NVIDIA GPU, a fresh Blackwell PC, the oldest office laptop, a
  ComfyQ box (K5–K7, K18, A17, A20).
- The PRO 6000 after a restart (M1). On 2026-12-09 a Windows restart at 00:16 left no farm until morning: the Farm
  app's **Launch at login** is off on the PRO 6000 (`farm-settings.json`), and the app starts the farm by itself only
  once it is open. First turn Launch at login on (Farm app ▸ its settings); at the next restart, log in and check the
  farm comes up and nothing else closed when the Farm app opened (farm.log may name numbers "left alone").
- Yours alone: the look and feel (A6, A13, A32, J19), your own client data after an update (A30), a GitHub token (G9),
  your files on F: (O1b).

### With farm-v0.0.75, on the RTX 4080

**Room for Unreal or Blender beside Strata** (10 minutes, all from the farm's panel)
1. **Strata** ▸ *Settings*: *Leave room for other programs* **6**, *Context per person* **128k**, then **Apply**. Expected: before you press, *Qwen4 35B-A3B keeps about 7.3 GB*, and no orange line about the context. It serves again within two minutes, and says *Free on the card now*: about 6 GB with nothing else open.
2. Open a scene in Unreal, Blender or Twinmotion, and ask for something long in LOL Chat. Expected: the answer is slower than before, and the scene still moves. *Only you can say:* is each of the two still usable?
3. Put back **0** and **512k**, then **Apply**. Expected: Strata takes the card again, as before.

**Get started with Strata: Code** (15 GB to download, then 10 minutes; nobody else connected)
1. The panel, **Get started**. Expected: **General** and **Code** are grey, and say that this farm serves with an older Strata: press *Serve with Ollama* first.
2. Press **Serve with Ollama**, in Ollama's section, then **Review…** under *Code*. Expected: Muse Glimmer with Strata, 39 tokens a second on a big card held to 16 GB (34 if you leave 4 GB to other programs), Fast's figure beside it, the 15 GB to download, Strata brought up to date, your context and places that change, and the licence.
3. **Apply**. Expected: the farm serves meanwhile; at the end it switches by itself if no client is open, else **Switch now**. It serves within two minutes. In LOL Vibe, ask for a page you have already asked of Qwen4. Held to 16 GB, our big card wrote 39 tokens a second; yours may be slower.
4. **Get started**, *Fast*, **Review…**, **Apply**: nothing to download. Then, in the section **Strata**, put back **512k** and **1** person, **Apply**: changing the model sets the context and the places it starts with. Expected: Qwen4 is back within two minutes.
*Only you can say:* is its code worth waiting about five times longer than Qwen4's? **General** is the same test with 40 GB to download: is its French worth waiting about three times longer?

### With farm-v0.0.74, when somebody has the computer for it

**Strata with a long context, on a real card of 8 or 12 GB** (10 minutes once Strata serves)
1. The panel, **Strata**: *Context per person* 128k, *People at once* 1, **Apply**. Expected: it serves again within two minutes.
2. In LOL Chat, paste a long document (a hundred pages) and ask for one detail of its first page. Expected: the first word within half a minute, and the right detail.
3. The same with 2 people. Expected: slower, a minute or two; on a card of 8 GB, the panel had said so.

**Get started on a real card** (the new Farm app on this computer or on a Spark, with nobody else connected; 10 minutes of yours, and the download)
1. Open the panel. Expected: **Get started** on top, three models. On this computer: General for 32 people, Code for 48, Fast for 48. On a Spark: 4, 1 or 2, 16. A model that is there already says *Already on this computer*.
2. **Review…** on one that is not in use. Expected: what it downloads and how long, what it replaces, the licence (Glimmer: not for people under 18; Nano: a preview).
3. **Apply** with a client open. Expected: people keep chatting during the download; at its end the button says **Switch now**, and how many people are connected.
4. **Switch now**. Expected: nobody can chat for a minute or two, then the model answers in the client, and its card says *in use*.
5. The same with every client closed (a place is held 15 minutes after the last message). Expected: it switches by itself.

**A Spark's farm that stops badly gives its card back** (the new Farm app on a Spark on Basalt, nobody connected; 10 minutes, most of it the model's load)
1. The farm serves. In a terminal on the Spark: `pkill -9 -f 'lol.js up'`. Expected: the Farm app starts it again by itself; after the model's load, a chat gets an answer. `nvidia-smi` shows one Basalt, not two.
2. Press **Stop** while the model loads. Expected: in about half a minute, `nvidia-smi` shows no Basalt.

**The first screen, on a computer with an NVIDIA Blackwell card, or an NVIDIA card and 64 GB of memory on Windows**
- Expected: *A small model to start with*, Gemma 4 E4B, about 10 GB. When the farm is up, the panel opens on Get started.

**Strata on a real home computer** (the test already in HUMAN_TESTS, if it is there): the section now says *For a few people, not for a class: they share its speed*. Get started's **Fast** does *Set up* and *Serve* in one press.
