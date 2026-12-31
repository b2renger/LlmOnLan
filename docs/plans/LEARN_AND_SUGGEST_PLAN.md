# LEARN_AND_SUGGEST_PLAN: lessons in the app, an example for each feature, a model that says what it can do

**Status: step 1 approved with its sentence by the owner, 2026-12-30 (19:21). The *Learn* panel of steps 2 to 5 becomes the Docs tab of [DOCUMENTATION_PLAN](DOCUMENTATION_PLAN.md). Step 1 is built (2026-12-30), for client v0.2.35.** The owner (13:56): *"I also want tutorials in app, examples and I want a model to be
proactive about telling its users what tools it can activate to create content (with blender, twin appcrafts, generating video with code
etc.) I want an example for each feature we have."* It completes [DOCUMENTATION_PLAN](DOCUMENTATION_PLAN.md) (approved the same day), which had
set lessons aside, and takes the place of [APPS_DOOR_PLAN](APPS_DOOR_PLAN.md)'s step 3. Everything that changes the client waits for v0.2.33.

## What exists (counted in the code)

| | Features | With an example | With a lesson |
|---|---|---|---|
| **The Computer** | 47 boxes and presets | **47** (the **?** of each box) | 15 lessons, 13 templates |
| **LOL Vibe** | about 25 (project, Preview, Annotate, Plan first, films, boards, sharing…) | **0** | **0** |
| **Open WebUI with our tools** | 11 (pictures with ComfyQ, documents, web search, voice, Blender, Twinmotion, Unreal, creative apps, the Computer, Home Assistant, image edits) | **0** | **0** |

And the chat speaks of a tool only for the creative apps, and only on a computer that has one. **On a student's bare laptop it suggests
nothing at all**: not that it can make a film from code, nor a picture, nor a page.

## What you would see

**1. *Learn*, one button in the top bar.** A panel at the side of the window, the same in every tab, sorted by what you want to do:

> **Make a picture** · **Make a film** · **Make a web page** · **Work in 3D** · **Ask my documents** · **Talk to it** · **Automate something** · **Drive an object**

Under each, two to six lines. A line is a feature, with two buttons:
- ***Show me*:** a lesson of three to six steps. The panel says what to click and moves on by itself once it is done.
- ***Open the example*:** a finished thing opens in its tab, to look at and to change.

**2. An example for each feature,** the finished thing first and the sentence that made it beside it (*Copy the sentence*). One example can show
several features:

| # | Example | Shows |
|---|---|---|
| 1 | A 20-second paper-cut film, *Marie's first day* | film from code, styles, making the .mp4 |
| 2 | A poster page with three versions | project, Preview, Side by side |
| 3 | The same poster, with three notes on it | Annotate, Pop out |
| 4 | A page with a mistake left in it | *Try to fix the errors* |
| 5 | A small site planned before it is written | Plan first, Keep going until done |
| 6 | A shader, a three.js scene, a slide deck | the skills, one each |
| 7 | A page in front of a graph (three sounds for a place) | Use the Computer, Publish |
| 8 | A page opened by the neighbours | Share on the LAN |
| 9 | A light that blinks on an ESP32 board | boards (needs one) |
| 10 | A photo changed twice: the coat, then the light | pictures and edits with ComfyQ |
| 11 | A course in PDF, with four questions to ask it | documents, and where an answer comes from |
| 12 | A question on today's news | web search |
| 13 | A talk of one minute, by voice | dictation, reading aloud |
| 14 | A chair in Blender, then its silk cover | Blender, physika |
| 15 | A pavilion lit at 6 p.m. | Twinmotion or Unreal (needs it) |
| 16 | A book cover from a photo | PhotoCraft (needs it); then one for each other Craft app |
| 17 | *Is the room too warm?* | Home Assistant (needs one) |
| 18 | The Computer's own 47 | they exist; the panel lists them |

An example that needs a program you don't have says so on its line and shows its picture, no more.

**3. A chat that says what it can do.** You write *"I need a teaser for our open day"*. The answer helps with the words, then adds one line: *I can also
make it as a short film, from code: open LOL Vibe and send this sentence.* The rule stays the one already measured: **one short sentence, only
when you ask for a thing to be made; never on a question, an explanation or a text.** The chat can't switch a tool on by itself: it says where.

## How it would work

- **One file a feature** (`docs/guide/`): what for, the sentence to type, the steps, the example, what leaves the computer. The guide's page, the
  panel's line, the lesson and what the chat may suggest are all made from it. Nothing is written twice; a test checks the buttons' names.
- **Lessons in LOL Vibe and the Computer** use the Computer's lesson engine, whose checks are already separate from its graph.
- **Lessons for Open WebUI can't point at its buttons:** we don't touch its page. The panel beside it shows a picture and gives the sentence, and
  you press *Next*. Its tab keeps its own look.
- **The suggestion** is our existing door: it is always there, with LlmOnLan's own features beside the creative apps.

## Steps

0. **Measure the suggestion before building it** (no change to the client; the open farm spark-59f9). Requests in French and English, half of them for things
   LlmOnLan makes, half ordinary questions, with the longer list. *Done when:* the right feature in 9 requests of 10 or more, a needless one in
   fewer than 1 answer in 20, and the time added is known.
   **Done 2026-12-30, and it passes** ([RESULTS](../spike/RESULTS.md) ▸ *A chat that says what else it can make*): on a computer with everything the
   right feature 31 times in 32, on a bare laptop 20 in 20, and no offer at all on 39 ordinary questions, both times. Left for step 1: three offers
   promised what LOL Vibe was never seen doing (a print-ready leaflet), so the list must also say what each feature doesn't do. And the list makes the model
   think less (491 tokens an answer, 1,334 without): no time added, but its answers' rightness is to be checked with the list on.
1. **The suggestion in the real chat.** *From you:* question 1. *You see:* the teaser example above, on a laptop with no creative app.
   **Built 2026-12-30** (`appsDoor.ts`: `TABS`, `RULES`). LlmOnLan's three tabs are always in the list, each with what it doesn't make; the creative apps join it when the computer has some. The switch is the one that existed,
   *Preferences ▸ Creative apps ▸ Let the chat suggest what this computer can do*. **The tab or the app is named in the answer's first sentence:** at the end, where it first stood, a person had read a page of advice before learning that a tab does the work.
   Measured on the client's own words ([RESULTS](../spike/RESULTS.md) ▸ *The chat names the tab that makes it*). The tutorial: 49, *The chat says where to make it*.
2. **The *Learn* panel with six features, whole:** film, web page, ComfyQ picture, documents, Annotate, the Computer. Each with its page, lesson
   and example. *Done when:* you follow two and say whether the length and the tone are right. **This is DOCUMENTATION_PLAN's step 1, made larger.**
3. **LOL Vibe's other examples** (2 to 9). *Done when:* each opens on a blank profile and a test opens all of them.
4. **Open WebUI's** (10 to 17), each made for real on the farm's model, with what it gets wrong said.
5. **French.**

Size: step 0 **S** (done in an hour), 1 **S**, 2 **M**, 3 and 4 **M** each.

## Questions

1. **What the chat may tell the farm's model.** Today, with your yes of 13:40, it says which *creative apps* this computer has and which are switched on. To
   suggest the rest it must also say which of LlmOnLan's own features this computer can use. The sentence I propose for privacy.md: *"While "Let the chat
   suggest what this computer can do" is on (it is, by default), the names of this computer's creative apps and of LlmOnLan's own features, and whether each is
   switched on, go to the farm's model with each new chat."* Recommended: yes. No file, no name, no content is added.
2. **Steps 2 to 4 right after v0.2.33?** Recommended: yes, step 2 first, for you to judge before the rest is written.
3. **Is the list of 17 examples the right one?** Strike out or add lines: this is where your knowledge of the classes counts most.
