# MOTION_APPS_PLAN: the ArtCraft apps and Blender, by words, inside LOL Motion

**Status: approved by the owner, 2026-12-31** (14:40, *"yes to all your recomendation"*: steps 1 and 2 with their sentence, Blender by way A with its own). Asked at 12:23: *"we should be able to use tools from appcraft or even blender from this lol motion tab"*. Written 2026-12-31, 12:39. **Step 0 comes first** (it needs the graphics card). Size **M**, then **S**, then **M**.

## What you would see

- You finish a film. You write under a shot: *"make the title glow"*, or *"draw an arrow that points at the door"*. The agent opens EffectCraft or AniCraft **without a window**, does it on that shot, and the shot in the list is new a few seconds later.
- You write *"put our logo on the last shot, cut out from its white ground"*. PhotoCraft cuts it out, VectorCraft redraws it if you ask, and the film uses it.
- You have a scene of your own in Blender. You say *"the second shot turns around my model"*. You pick your file once, and the shot is drawn from it.
- **Nothing new to learn:** the switches are those of **Preferences ▸ Creative apps**, already there for the chat. An app that is off is never used: the agent says which switch turns it on.
- **By hand and by words work on the same file.** What the agent did, you open with **Open in EffectCraft** and change yourself; what you did, the agent keeps.

## What exists already (read in the code, 2026-12-31)

| Piece | Where | What it gives |
|---|---|---|
| The apps' door: five small tools for the thirteen ArtCraft apps, each app started without a window and held to one folder | `shell/src/main/appsDoor.ts` | the way in; today only the chat has it |
| A shot opened in EffectCraft or AniCraft, drawn again when its file changes, its work kept through a *Redo* | `shell/src/main/handWork.ts` | the way back into the film: nothing to add |
| A shot drawn by Blender from a small program the agent writes | `shell/src/main/blenderShots.ts` | Blender without a window, checked, stopped after 20 minutes |
| The agent can already be given a tool server (the Computer's) | `shell/src/main/studio.ts`, `buildPatch` | one more entry, not a new mechanism |
| The agent's own client shows a tool's picture to a model that sees (PNG, JPEG, WebP, GIF) | `@deepseek-ai/dsh-mcp-client`, its README, line 87 | the agent can look at what the app made. **Read, not run** |

So the work is small in code. **What is not known is whether the farm's model does it well**: that is step 0.

## What must be right

1. **The folder.** In a chat, an app works in a folder of that chat. Here it must be the shot's own folder, given by the program and never by the agent: two films open in turn must not share one. An app that has no folder limit of its own (FilmCraft, GridCraft) is not offered here.
2. **One hand at a time.** While you have the work open in the app's window, the agent waits and says so. Otherwise one of the two saves over the other.
3. **The same guard on what a work names** as today: nothing on another computer, nothing outside the film.
4. **A way back.** The work before the agent's change is kept, and one press puts it back. A person who says *"no"* loses nothing.
5. ***Plan first*** refuses these tools, as it does for the Computer's.
6. **Time.** An animated title made in EffectCraft from the chat took 52 s and 21 calls ([RESULTS](../spike/RESULTS.md)); a ball that bounces in AniCraft, 105 to 159 s with its recipe. A film's own drawing is often quicker: the agent uses an app when you name it, or for what the film's page can't do.

## Steps

0. **Does the farm's model do it?** Size **S**, no product code. Ten requests on finished shots (six for EffectCraft, two for AniCraft, two for PhotoCraft), through the door, on a scratch copy of three films. Judged on the picture: done as asked, the rest untouched. *Done when:* the table is written. **Under 7 of 10, step 1 changes** (ready-made recipes for the five most common requests in place of free tools).
   **Done, 2026-12-31: 5 of 10**, so step 1 changes ([RESULTS](../spike/RESULTS.md) ▸ *Ten requests on finished shots*). Then, the same evening: the two drawings pass once the model sees the shot; and **told the facts of its own picture, the model corrects nothing** (0 of 5), so no such look is built.
   **Step 1 is now: 1a**, what fails with the apps is done by the film's own page (a fade to black, a word that shines, an arrow or a circle that follows a thing, a logo cut out): built, for client v0.2.39. **1b**, after it: EffectCraft's four that went well (a text, black and white, a slow zoom, grain) as ready-made changes, whose words and amounts the model chooses.
   **A choice for the owner in 1b** (not asked yet; nothing built):
   - **By the film's own page (recommended).** Black and white, a slow zoom and grain become three more words of a shot's line, as `"black"` already is, and the page draws them over whatever made the shot, a clip or a Blender shot included. Nothing to install, the same on a Mac, seen at once. The text over a shot is step 8 of [MOTION_IDEAS_PLAN](MOTION_IDEAS_PLAN.md), already approved. EffectCraft stays what you open by hand.
   - **By EffectCraft, through its door.** The change can then be opened and refined in EffectCraft. It needs the app and its switch. It is quick: written by hand, the five changes took under a second each and up to 4.6 s to draw ([RESULTS](../spike/RESULTS.md) ▸ *Ten requests on finished shots*).
1. **EffectCraft and AniCraft, on a shot.** Size **M**. The door for the agent, held to the shot's folder; the wait while the window is open; the way back; the line *"changed with EffectCraft"* under the shot; the tutorial. *Done when:* the ten requests pass in the real client, a work done by hand is still there after one of them, and with the switch off no tool reaches the agent.
2. **A picture made for the film** by PhotoCraft, VectorCraft or DesignCraft. Size **S**. It is saved in the film's folder and a shot uses it like a picture you gave. A picture of yours enters only when you pick it, as today.
3. **Your own Blender scene.** Size **M**. Two ways:
   - **A. From your file (recommended).** You pick a `.blend`; the agent writes the camera, the light and the movement; Blender draws it without a window, from a **copy**. Your file is never written. It is the maker of today, starting from your scene in place of an empty one.
   - **B. In your open Blender window**, with the tools the chat has. You watch it happen. But those tools run any program in Blender, with your rights, on the file you have open, and the film can't be drawn again later without that window.
   - *A* first. *B* stays what the chat does, and I would add it here only if *A* is not enough for you.
   - **State, 2026-12-31: way A, approved by the owner at 14:40 with its sentence, is built on the branch `motion-own-blend`, not released** ([client.md](../context/client.md) ▸ *A shot of the person's own Blender file*). What the agent learns of the file is a list made by us: names, sizes, parts, groups, cameras,
     what moves and when, how many lamps. Still to do: its tutorial's picture, a run on the graphics card and on a Mac, and one sentence in the skill `motion-3d`.

## What leaves the computer (two sentences, approved 2026-12-31 14:40; each enters the privacy page in the commit that builds its step)

- For steps 1 and 2: *"With a creative app's switch on, LOL Motion's agent can use that app on the film you have open. What the app answers (names, measures, a picture of the work) goes to the farm's model; the farm keeps nothing, and the agent's copy stays in LlmOnLan's data folder on this computer for 30 days. The app reads and writes in the film's folder only."*
- For step 3, way A: *"When you give a film a Blender file of yours, LlmOnLan draws the shot from a copy of it on this computer. The names of the things in the scene, their sizes and small pictures of the shot go to the farm's model. The file itself does not leave this computer."*

## Not in it

FilmCraft (a film of films: the list does that), SoundCraft (the films are silent, the owner, 2026-12-31), Twinmotion and Unreal (they need their window and a graphics card of their own; to be seen after step 3).
