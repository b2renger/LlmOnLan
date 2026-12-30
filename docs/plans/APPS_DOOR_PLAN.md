# APPS_DOOR_PLAN: the ArtCraft suite, SketchUp and Rhino as tools, and a chat that knows them

**Status: steps 0 to 2 are released in client v0.2.33 (approved by the owner, 2026-12-29 20:22 and 2026-12-30 13:40 and 19:21): PhotoCraft and the twelve other ArtCraft apps, on Windows and, written from the
makers' files but never tried, on a Mac. Step 3 (the chat suggests) is approved with its sentence (LEARN_AND_SUGGEST_PLAN step 1). SketchUp waits for the owner's account, Rhino for a computer that has it.** The owner's asks: *"I want one for
sketchup, one for rhino, one for the ArtCraft suite. They should all work the same way we established for unreal, twin
motion, blender and comfyq"* (18:29), and *"the chat needs to be aware of all the available tools and should be able to
suggest those to the user when it is pertinent"* (19:46). Part of [the overview](NEXT_CHAPTER_OVERVIEW.md); the evidence
is in [CREATIVE_APPS](../research/CREATIVE_APPS_2026-12-29.md). Size **M** for steps 0 to 3, then **S** an app.

## What you would see

- **Preferences ▸ Assistant tools** lists every creative app this computer has, with one switch each: PhotoCraft,
  SketchUp, Rhino, Blender… An app that is not installed is greyed, with its download page.
- **In any chat**, someone writes *"I need a cover for my booklet"*. The answer offers it: *"PhotoCraft is on this
  computer and can make it. Shall I?"* If its switch is off, the answer says where to turn it on.
- **To use one of your photos**, the chat opens the computer's own *Open file* window and you pick it. The finished work is in
  one folder of your data, with a link in the answer.
- The same apps are available to LOL Vibe's agent, and later to the Computer and LOL Motion.

## The problem with doing it exactly as before

Today each app is its own entry in Open WebUI, and each entry sends its whole list of tools with every message.

| App | Tools | Size of its list | About, in tokens |
|---|---|---|---|
| PhotoCraft | 20 | 23,680 characters | 6,000 |
| VectorCraft | 34 | 41,990 | 10,500 |
| FigCraft | 27 | 48,227 | 12,000 |
| EffectCraft | 28 | 25,678 | 6,400 |
| DesignCraft | 27 | 20,534 | 5,100 |
| FilmCraft | 17 | 8,044 | 2,000 |
| AniCraft | 5 | 1,925 | 500 |

(Measured 2026-12-29 on the installed versions; tokens at 4 characters each, an estimate.) All seven switched on would
fill a third of a 128k conversation before the first word. And a model only knows an app whose entry is switched on in
that chat, so it can never suggest one that is off.

## Options

- **A. One entry per app, as today.** Simple, and proven five times. But: the sizes above, an Open WebUI restart at each
  switch, and no suggestions.
- **B. One door for all apps (recommended).** One entry, *Apps on this computer*, with four small tools: *which apps*,
  *find a tool*, *describe it*, *run it*. The client answers it on the listener it already has (`mcp.ts`, 127.0.0.1) and
  talks to each app behind it.
  - The door's list of apps reaches the model with every message: Open WebUI asks each selected tool server for its
    instructions at each message and adds them to the system prompt (0.14.3, `utils/middleware.py:3138`). So the chat
    knows the apps with **no new call into Open WebUI**.
  - An app switched on or off needs no restart.
  - The rules live in one place: the folder an app may write in, the tools kept out, the pictures that come back.
  - The cost: one or two more steps per job (find, describe, then run). **Not measured yet: step 0.**
- **C. Both.** B for every app, and A stays for the apps that have it today (Blender, Twinmotion, Unreal, ComfyQ, the
  Computer).

**My recommendation: C, which is B added beside what works.** Nothing working today is changed. The door lists the five
existing tools by name, so the chat can suggest them too, and sends the person to their switch.

**Why I think B will work here:** three makers chose the same shape on their own. Unreal's server has four such tools
(Qwen4 drove it on 23 December), AniCraft has five, and ArtCraft's own server for its whole suite has exactly these four.

## The apps, one by one

| App | How we reach it | What to know |
|---|---|---|
| **ArtCraft suite** (Photo, Vector, Effect, Design, Fig, CAD, Ani, Film) | the client starts the app's own server (`<app>-cli.exe mcp --headless`), held to one folder of the person's data | Eight jobs done with Qwen4 today. Seven keep to the folder they are given; **FilmCraft 0.21.1 has no such limit**: it waits for a version that has one, or gets a check of our own on every path. |
| **SketchUp** | [sketchup-mcp2](https://github.com/zinin/sketchup-mcp2) (MIT): a small extension in SketchUp, and a Python server the client starts | SketchUp 2026 is on this computer. Its default port, **9876, is also Blender's**: ours moves to another. The extension makes a secret token; the client reads it from its file, never shows it. The Python server would ship in our installer; what it needs comes from PyPI when its switch is first turned on, as Blender's does. `eval_ruby` (any Ruby code, with full access to the disk) is on by default. |
| **Rhino** | [RhinoAI](https://github.com/mcneel/RhinoAI) (MIT, by Rhino's own makers): a plugin with its own HTTP server, `http://localhost:10500/` | Rhino 8.19 or later. **Rhino is not installed here, so nothing about it is tested.** It can run commands, Python and C#. One port per open document. |
| **physika** (in Blender) | an add-on and a command line, **no tool server of its own named on its page** | Cloth, soft bodies, hair, liquids. Reached through Blender's existing tool with a short guide for the model. The add-on is GPL: installed by the person, never shipped by us. |

**Code-running tools** (`eval_ruby`, Rhino's Python and C#): I recommend leaving them on, as Blender's is, because roofs,
joinery and arrays are impossible without them. The switch says in plain words what it allows. The other choice is off
by default, with a second switch.

**Your own pictures: the piece that is missing.** Open WebUI never gives a tool the files attached to a chat (checked on 0.10.2,
to check again on 0.14.3): the model sees the photo, PhotoCraft doesn't. Today's cover worked because the photo was already
in the folder. Two ways:
- (a) **A small tool, *ask for a file* (recommended):** the client opens the system's file window, copies what you pick
  into the apps' folder and tells the model its name. One window at a time; *Cancel* means no.
- (b) You put the file in that folder yourself. Nothing to build, and easy to get wrong.

**A class at once:** PhotoCraft's job by 15 people at the same time: all done, 67 s in the middle. By 30: 29 done inside
200 s, 151 s in the middle, and one model step in twenty took over 31 s. Usable, slow at 30. The apps run on each
person's computer; only the model is shared.

## Steps

0. **Measure before building** (one session, on the graphics card). Nothing in the client changes.
   - The same four Craft jobs, with the app's direct tools and through a stand-in door: time, calls, refusals, result.
   - Sixty requests in French and English, each with the app it should suggest, or none: right answers, **false
     suggestions**, and the time added. With the list in the instructions (B), and with the list missing.
   - *Done when:* a table says whether B costs less than a quarter more time, and suggests wrongly in fewer than 1
     request out of 20. If not, the plan comes back to you with option A.
   **Done 2026-12-29, and it passes** ([RESULTS](../spike/RESULTS.md) ▸ *One door in front of the creative apps*): the door costs **12 % more time**
   over 36 jobs a side (limit 25 %), with the same finished work. It offers the right app in 107 requests of 108, and
   names an app wrongly in 7 answers of 180 (limit 1 in 20). Two things for step 2: EffectCraft alone is 44 % slower
   through the door, and VectorCraft 29 %.
1. **The door, with one app: PhotoCraft.** Its switch, *Test connection*, a folder in the person's data, its pictures
   kept and shown in the answer as ComfyQ's are, and *ask for a file*. *You see:* a book cover made from a chat, with a
   photo you picked. *Done when:* that job runs on Open WebUI 0.14.3 for real, the file window's wait included, and a path
   outside the folder is refused by a test.
   **Done 2026-12-29** (`shell/src/main/appsDoor.ts`, not released yet). In the real client on Open WebUI 0.14.3 with Qwen4: the
   photo picked in the system's window, a finished cover in under 30 s (picture, layered file, PDF), then changed on
   request in about 70 s. A window left open for 4 minutes is answered, and a later pick is kept. *For step 2:* that
   change took 102 calls where a crop does it, so each app deserves a few lines of recipes.
2. **The rest of the suite.** Each app: installed or not, its version, its switch. *Done when:* each of the eight jobs of
   today passes through the door; FilmCraft only with its folder check.
   **Released in client v0.2.33** (the owner, 2026-12-30 19:21): all **thirteen** apps of the suite, not eight. Each did its job once at least, its file opened and looked at ([RESULTS](../spike/RESULTS.md) ▸ *Thirteen creative apps*). A simple job takes
   one to three minutes, a layout or a drawing to scale up to five. In the real client: the thirteen rows with *Test connection*, and a logo made from an Open WebUI chat. Three things to decide:
   - **All thirteen, or some?** Recommended: all, with CADCraft's plans said to be checked line by line: 2 of 4 were right.
   - **FilmCraft and GridCraft have no folder limit of their own.** Our check reads every text of a call, and FilmCraft loses the commands that no path can hold back
     (the microphone, the media browser, downloads). Recommended: yes, in; the plan above asked for exactly that check.
   - **One word of [privacy.md](../context/privacy.md):** it says *"With a creative app's switch on (PhotoCraft; Preferences, off by default)"*. With more apps, *PhotoCraft;* goes, which
     is your sentence of 29 December, below, as you approved it.
3. **The suggestion.** The door selected in new chats, and the same list given to LOL Vibe's chat and agent. *You see:*
   the answer that offers PhotoCraft. *Done when:* step 0's sixty requests give the same scores in the real client.
   *Open WebUI's half came with step 1* (approved with it): with the real prompt, the right app in 99 requests of 108, a
   wrong one in 5 answers of 180. LOL Vibe's half is left.
4. **SketchUp.** *From you:* installing the extension in SketchUp 2026 (one file, one restart), or your yes for a session
   to do it. *Done when:* a table, a small house with a roof, and an export are done by Qwen4 on the real SketchUp.
   **2026-12-30:** the extension 0.5.0 is installed (the owner's yes, 13:56). SketchUp's first start asks to accept Trimble's terms and to sign in: the owner's to do, then the trial.
5. **Rhino.** *From you:* a computer with Rhino 8.19 or later. *Done when:* the same three jobs on the real Rhino.
6. **physika** as a guide beside Blender's tool. *From you:* the add-on installed in Blender 4.5 or later. *Done when:*
   a cloth falls on an object, checked on several frames, not one.
   **Measured 2026-12-30** (physika 0.5.0 in Blender 5.1, installed with your yes): with the guide Qwen4 does a falling silk and
   a jelly cube 6 times out of 6, without it 1 time out of 6 ([RESULTS](../spike/RESULTS.md) ▸ *physika through Blender's
   tool*). [The guide](../spike/blender/physika-guide.txt) is written. *Left:* give it to the model only when Blender has the
   add-on. That changes the client: after v0.2.33.

Each step brings its help text, its tests, and its line of [owui-contract](../context/owui-contract.md).

## Three rules for whoever builds it

- **The list must not change between messages.** It says which apps are installed, each *on* or *off*, never which are
  running: a system prompt that changes makes the engine read the whole conversation again, for every person. *Find* and *run* say
  whether the app is open.
- **The checks are in our code, not in the prompt:** the folder, the hidden tools, the size of a picture.
- **The existing table idea stays** ([CREATIVE_APPS_MCP_PLAN](CREATIVE_APPS_MCP_PLAN.md) step 1): one list of apps, not
  one path of code per app. Godot and Figma, approved there, join the same list.

## Privacy: the sentence added to [privacy.md](../context/privacy.md) (your yes, 2026-12-29)

> With a creative app's switch on (Preferences, off by default), what that app's tools answer (names, measures, a
> picture of the document) goes to the farm's model with the next request; Open WebUI or LOL Vibe keeps it with the
> chat; the farm keeps nothing. While *Let the chat suggest this computer's apps* is on, the names of the creative apps
> **installed** on this computer, switched on or not, go to the farm's model with every message. A file reaches an app only
> when the person picks it in the file window.

The second sentence is new: no list of a person's software leaves the computer today. To suggest an app that is off, the
model has to know it is there. The list goes to the school's farm only, which keeps nothing. PyPI, named in privacy.md for
the Blender tools, would be named for SketchUp's too.

## Questions

1. **The door beside what exists (C)?** Recommended: yes, after step 0's numbers.
2. **Selecting the door in new chats** uses the same write as Blender's (`ui.tools`), for one more tool. On 5 November
   you said Open WebUI gets no new call; this is the same call with one more name in it. Recommended: yes, with *Let the
   chat suggest this computer's apps* on from the start and one switch to turn it off.
3. **Code-running tools on by default** in SketchUp and Rhino, as in Blender? Recommended: yes, said plainly.
