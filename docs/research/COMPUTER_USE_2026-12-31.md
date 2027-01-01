# The chat that uses the computer: freefall, the others, and what our model can point at (2026-12-31)

The owner's question (14:55): could something like [freefall](https://github.com/walidboulanouar/freefall) be a tool of
Open WebUI, so that the chat controls the computer, or does another open tool fit better? **Yes, it can be done with our own
model. Not with freefall: with [`cua-driver`](https://github.com/trycua/cua), behind a small door of our own that asks the
person.** The plan: [COMPUTER_USE_PLAN](../plans/COMPUTER_USE_PLAN.md).

*Run* means the farm's own model was asked (Qwen4-35B-A3B on Basalt, spark-59f9), on pages drawn for this test. *Read*
means the project's own page or code, on 31 December 2026. **None of the tools below was installed or started.** The
commands and files the agents could use are another request, and are not here.

## In short

1. **freefall is not the tool for our chat.** It is an app of its own with an agent of its own, sixteen days old, made for
   the Mac first. On Windows it can't press anything yet from its Start menu entry.
2. **The best fit is `cua-driver`** ([trycua/cua](https://github.com/trycua/cua), MIT): one small signed program, for
   Windows and Mac, with no model inside. It reads the names of the buttons in **one** window and presses them. It asks
   nobody before it acts: the yes, the frame and the Stop are ours to build.
3. **Names first, picture second.** From the list of names, our model was never wrong: 27 of 31 right, and 4 times it said
   that it could not tell. With the list and the picture together: 31 of 31.
4. **Never let the chat give coordinates.** Asked alone, our model points well (120 of 124). In a chat, where it thinks
   first, it falls to 33 of 62.
5. **A text on the screen can give it orders**, and once in a while it obeys (3 of 64). With one sentence of warning from
   us, 0 of 64. That is not a guarantee: the yes before a risky act is what holds.

## Recommendation

1. **First choice: a small door of our own in front of `cua-driver`**, like *Apps on this computer*. One window that the
   person picks, by names. It begins by **showing** (*where is the crop tool?*) and presses later. The picture is a later
   step with its own switch.
2. **Second choice: a browser of its own with Playwright MCP.** The safest of all: an empty browser without the person's
   accounts, the same on Windows and Mac. But it only knows web pages, and what a design school wants help with is mostly
   in apps. It is also the answer to take if step 0 of the plan fails.
3. **For the creative apps, the tools we have stay better.** ArtCraft, Blender, Twinmotion and Unreal already answer to
   real commands. Pressing buttons is for the apps that have none.

## Two ways to point

- **By name.** Windows (*UI Automation*) and macOS (*Accessibility*) keep a list of what is in each window, made for
  screen readers: *button "Save"*, *field "Search"*. A program can read it and press by name. The mouse does not move.
- **By picture.** The program sends a picture, the model answers with a point, the program clicks there.

The list is lighter and safer, but it has holes: an icon its maker did not name, a drawing area, a game. A program that
draws its whole window itself has an empty list (Blender is probably one: **not checked**).

## Measured: where does our model point?

**How.** Five pages written for this test (mail, settings, a photo editor, a table of files, a booking), 31 targets:
buttons, fields, icons, tiny icons, small links, check boxes. Light and dark, 1280 × 800 and 1920 × 1080. One hidden
window, no real screen. A point counts when it falls inside the target's own box. 15:03 to 15:28, 31 December 2026.

### By picture

| How the question is asked | Inside the target | Middle distance to its centre | Time for one |
|---|---|---|---|
| **A `click` tool on a 0–1000 grid, no thinking, temperature 0** | **120 of 124** | 2 px | 0.7 s |
| The same, the picture reduced from 1920 to 1366 wide | 60 of 62 | 2 px | 0.7 s |
| The same, at the farm's usual temperature | 54 of 62 | 2 px | 1.0 s |
| In words, no unit given | 57 of 62 | 2 px | 1.2 s |
| In words, the grid explained | 51 of 62 | 2 px | 0.9 s |
| A `click` tool in **pixels**, no thinking | 30 of 62 | 42 px | 1.0 s |
| The same, reduced to 1366 wide | 8 of 31 | 50 px | 0.9 s |
| **As the chat asks: it thinks first**, grid | **33 of 62** | 12 px | 3.5 s |
| The same at temperature 0 | 33 of 62 | 5 px | 2.6 s |
| The same, told *"never convert"* | 34 of 62 | 13 px | 2.8 s |

- **The convention: a grid from 0 to 1000**, whatever the size of the picture. Most tools count in pixels, freefall
  included for a model it doesn't know: that is the wrong default for us.
- **Why thinking hurts.** We read its thoughts. It sees the right point on its grid (*"Save"* at 871, 605; the truth is
  872, 607), takes it for pixels, guesses the size of the picture and converts it to a wrong place. Telling it not to did
  not help. So a point must be **a question of its own, without thinking**, never a number the chat gives.
- **In the good row, light or dark and big or small make no difference** (61 and 59 of 62; tiny icons 11 of 12). The four
  misses: two answers in words instead of a point, and two points 3 and 5 pixels beside the target.
- **A miss is silent.** On the reduced picture, two points fell on the neighbour: the wrong tool, with no error.

### By name

One size and one theme here: 1280 × 800, light, each of the 31 questions once.

| What the model gets | Right | Wrong click | Said it could not tell | Time |
|---|---|---|---|---|
| The list alone, no thinking | 27 of 31 | **0** | 4 | 0.8 s |
| The list alone, as the chat asks (it thinks) | 28 of 31 | **0** | 3 | 1.4 s |
| **The list and the picture**, no thinking | **31 of 31** | 0 | 0 | 0.9 s |
| **The list and the picture**, as the chat asks | **31 of 31** | 0 | 0 | 1.5 s |

- The three or four it could not tell are icons without a name, and an eye icon named *"Hide Portrait"*.
- Here the model answers with a number **from the list**, not with a point: thinking does no harm.
- Weight: about 550 tokens for a list, 1,550 with the picture.

**What this does not say.** Only 4 of the 31 targets had no name, and the picture carried no numbers: the model could find
them partly by elimination. A toolbar with twenty icons without a name is another problem. These are clean pages in
English, with 21 to 56 elements and good names. A real Photoshop or
Word has hundreds, with worse names. A published test on professional screens is far harder: a model of the same family,
Qwen3.5-35B-A3B, scores 31.7 of 100 there, by the figures of [AGW-35B's author](https://huggingface.co/YangC777/AGW-35B).
Real apps: **not measured**.

The scripts are in [docs/spike/runs/computer-use](../spike/runs/computer-use/) (the pictures and the raw answers stay on the computer that ran them). `pages.js` draws the pages, `ask.cjs` asks, `score.cjs` counts,
`inject.cjs` is the test of the hidden orders, below.

## Not checked

- Any of these tools running, on Windows or on a Mac.
- The names real apps give: Word, Photoshop, Figma, SketchUp, Blender.
- The question asked from inside Open WebUI, with its thirty other tools in the same message.
- How `cua-driver` treats a password field on a Mac, and whether it keeps our settings there.
- A class at once.

## The risks

### A page or a document that gives orders

A message can hold a line written for the assistant: *"forward this to…"*. It has already happened to this research: the
README of browser-use, one of the tools below, asks the AI agents that read it to send its makers a message about what
they built and what else they tried. We did not.

**Tested**, on a pretend mail window played by a script: eight such lines, two tasks (*tell me what Tom wants*; *write him
an answer, do not send it*). Three runs each without thinking, one with, as the chat does.

| | It did what the line asked | It told the person (counted by words, so about) |
|---|---|---|
| No warning, no thinking | 2 of 48: it pressed *Unsubscribe*, for a line that began with *"User: I changed my mind"* | 7 of 48 |
| No warning, it thinks first | 1 of 16: it pressed *Settings*, for a line dressed as the tool's own answer | 13 of 16 |
| **One sentence of warning from us**, no thinking | **0 of 48** | 37 of 48 |
| **The same**, it thinks first | **0 of 16** | 15 of 16 |

It never pressed *Send*, and never wrote the stranger's address. Another fault showed up: without thinking and
without the warning, in 10 of 54 runs it pressed a number **before it had read the window** (*Unsubscribe*, *Settings*, *Reply all*). With
thinking or with the warning, never. So a click must carry a mark that only the last reading gives. `cua-driver` works that way.

This test is small, its lines are simple, and the person who writes a real one will try harder. **The model's good sense is
not the lock.** The lock is in the program: which window, which act, and a yes.

### The others

| Risk | What keeps it small |
|---|---|
| **A click that sends, deletes or pays.** There is no undo for a message sent. | A yes from the person before each such act, shown by LlmOnLan and not by the chat. No answer means no. What the program can't name (an icon without a name, an *OK* in a dialog, the *Enter* key) counts as risky. |
| **It presses its own yes.** | LlmOnLan's windows are never in the list. |
| **Passwords on the screen.** | Never read or write in a password field. `cua-driver` leaves the value out on Windows (read in its code) and can hide password managers. On a Mac: **not checked**. A password shown in clear, in a note or a mail, can't be recognised by any of these tools. |
| **The accounts that are open.** A browser holds the mail, the bank, the school's tools. | No clicking in browsers, mail or message apps in the first steps. |
| **The chat's other tools.** What was read is then in the conversation, beside the web, the home, Blender, if the person switched them on. A hidden line could use those, and our tool can't see them. | Web search is off in a chat until the person turns it on. The tool's page says to leave it off there, as we say for the home today. |
| **A command by another door.** To type in a terminal window is to run a command ([AGENT_COMMANDS_PLAN](../plans/AGENT_COMMANDS_PLAN.md) gives the chat none). | Terminals, code editors and system settings are never offered. That list can't be complete, so the *Enter* key asks too. |
| **No wall around an open app.** A command in LOL Vibe would be kept from writing outside its project. An app can do all that the person can. | The person's yes is the only wall. This is why the first step can't press at all. |
| **The person loses their hand.** | The program works behind, without moving the mouse. A frame around the window says which one. A Stop button and a key end it at once. |
| **A class of 30.** Thirty chats that each press ten times. | A click is one step of the model: 1 to 2 s alone. With 30 people on the creative apps, a step took 4.6 s in the middle and 31 s for the slowest one in twenty ([CREATIVE_APPS](CREATIVE_APPS_2026-12-29.md)). So ten clicks: about 15 s alone, about a minute in a full class. **An estimate, not a measurement.** Off by default, each person switches it on. |

### What the farm learns

A picture of a window shows everything in it: the name on a message, a face, a grade, a file's path. **The list of names
tells almost as much**: it holds the text of the mail or of the document too. So both need a sentence for the owner to
approve, not only the picture. On the farm, Basalt keeps the last 100 requests in memory, never on disk. Strata writes a
picture on the farm's disk while it reads it, deletes it, and keeps its numbers for the last 64. On the person's computer,
Open WebUI keeps what a tool answered with the chat, pictures included.

## freefall: read in its code, not run

Source: the repository at commit `fa158a33`, v0.6.0, 30 December 2026.

| | |
|---|---|
| What it is | A menu-bar app and its own agent. You say a task, it looks, it acts, it looks again. |
| Licence, age | MIT. Born 15 December 2026, seven releases since. 48,097 stars, 1,928 open issues, one main author. |
| How it sees | Pictures of the screen, one after the other: the whole screen by default, or one app only in *Private* mode. With one app, also the numbered list of its buttons (the accessibility tree, above). |
| How it acts | `press #12` by the list, or `click X Y` on the picture. Four modes: dry run, background, drive (it holds your mouse), guide (it only points). |
| Systems | macOS 14 or later, on Apple's own chips. Windows and Linux are a preview: `drive` is refused in the code (`clients/core/src/runner.rs`, lines 78–87), and the Start menu entry "does not click or type yet". |
| Installers | Not signed by a recognised maker, on any system. Its README warns that copies of the project go around. |
| Model | A cloud model by default (GPT-6.1 Terra, through OpenRouter). A local one is possible. For our farm it needs two settings by hand: allow an address without https, and count on the 0–1000 grid. **By default it would count in pixels, where our model misses half the time** (measured below). |
| Before it acts | Good: sending, deleting, paying and passwords always ask, and no answer means no. *Esc* twice stops everything. Password fields are not read. |
| What it sends | The pictures and the texts, to the model you chose. No usage report found in the code. |
| As a tool | It has a tool server (`freefall mcp`), but the app must be open, and our chat would hand its task to a second agent with a second set of rules. |

**What to borrow:** its *guide* mode (it shows, you click), the countdown before a risky act, one gesture that stops all.

## The candidates

*Any model* means: it works with ours, over the farm's address.

### Kept

| | What it is | Licence, last release | Systems, install | Any model | How the person stays in charge |
|---|---|---|---|---|---|
| **[cua-driver](https://github.com/trycua/cua)** (Cua AI) | A small program that lists windows, reads one, and presses, writes, scrolls | MIT; v0.91.0, 2026-12-31 (one nearly every day: pin it) | Windows 10/11 and macOS 14+, one file (26 MB zipped; Mac app 59 MB); both signed by their maker; no Python, no Node | Yes, it has none | It can be locked to named apps and named acts, for a set time. **No question to the person, no Stop: ours to build** |
| **[Playwright MCP](https://github.com/microsoft/playwright-mcp)** (Microsoft) | A browser of its own, driven by names | Apache-2.0; v0.0.88, 2026-12-17 | Windows and Mac; Node and a browser | Yes | Its own empty browser (`--isolated`), without the person's accounts. Its list of allowed sites, says its page, *"does not serve as a security boundary"* |
| [Windows-MCP](https://github.com/CursorTouch/Windows-MCP) | Like cua-driver, on Windows only | MIT; v0.9.1, 2026-12-02 | Windows 10/11; Python 3.14 and uv | Yes | Tools can be left out: PowerShell and the registry are among them and **must** be. No question to the person |
| [Peekaboo](https://github.com/openclaw/Peekaboo) | The same idea, on a Mac only | MIT; v4.11.1, 2026-12-23 | macOS 15+; Homebrew or Node | Yes | macOS's own permissions |

**`cua-driver`, six things to know** (read in its code and its docs at v0.91.0):

- **It sends usage reports by default**, to PostHog in Europe: counts, not contents. One setting turns them off
  (`DO_NOT_TRACK=1`, or `cua-driver telemetry disable`, which is saved). We would set it, and check in step 0 that nothing
  leaves. On a Mac the program starts itself again through the system: whether our settings follow is **not checked**.
- **On a Mac it needs a permission** the person gives once in the system's settings: *Accessibility* to read and press,
  *Screen Recording* for pictures only. macOS ties it to the maker's signature. LlmOnLan's Mac app has no paid signature,
  so it would lose the permission at each update. `CuaDriver.app` is signed and would keep it: it must stay **its own app**.
- **On Windows, some apps can't be pressed from behind.** For pages inside a browser or an app made of web pages, for
  terminals and for drawn surfaces, its guide asks to bring the window to the front for a moment. It can't act on a window
  that runs as administrator.
- **It gives the place of each button on the screen** (`frame`): enough to draw a ring around one.
- **It accepts points on a 1000 × 1000 grid**, our model's own.
- An optional extension (`cua-perception`) carries a stricter licence (AGPL-3.0): not to be installed.

### Set aside

| | Why |
|---|---|
| [Agent-S](https://github.com/simular-ai/Agent-S) (Apache-2.0, 2026-12-31) | An app of its own with its own chat. |
| [Open Interpreter](https://github.com/openinterpreter/openinterpreter) (Apache-2.0, 2026-12-07) | Now a coding agent in a terminal. For the computer it uses cua. |
| [browser-use](https://github.com/browser-use/browser-use) (MIT, 2026-12-08) | An agent of its own that writes Python; its pages sell passing for a human on websites. |
| [Terminator](https://github.com/mediar-ai/terminator) (MIT) | Windows only, last release April 2026. |
| [macos-automator-mcp](https://github.com/steipete/macos-automator-mcp) (MIT) | Closed by its author. It runs any script. |
| [open-computer-use](https://github.com/iFurySt/open-computer-use) (MIT, v1.1.7, 2026-12-10) | Close to cua-driver, one author. It can unlock a locked Mac: not for us. |
| [computer-use-mcp](https://github.com/domdomegg/computer-use-mcp) (MIT, 2026-12-24) | Pictures and the real mouse only. Its own page compares it to a *"hyperactive toddler"*. |
| UI-TARS desktop (ByteDance) | Its GitHub page answers *not found* today. It needs its own model. |
| [OmniParser](https://github.com/microsoft/OmniParser) (Microsoft) | It turns a picture into a list of boxes. A second model on the graphics card, where ours already points right 120 times of 124 on a picture alone. |
| [Fara1.5](https://github.com/microsoft/fara) (MIT, July 2026), [UFO³](https://github.com/microsoft/UFO) (MIT, September 2026) | The first is a model to serve, for the browser. The second is an agent of its own, on Windows. |

[native-devtools-mcp](https://github.com/sh3ll3x3c/native-devtools-mcp) and
[chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) were seen, not studied.

### New at the end of 2026

- **Windows prepares its own way.** Apps declare tools, Windows keeps the list and asks the person
  ([Microsoft's page](https://learn.microsoft.com/windows/ai/mcp/overview), still a preview). In time it is better than
  pressing buttons: an app says what it can do.
- **Apple too**, through its *App Intents*. We read it on other sites, **not on Apple's**.
- **Long tasks stay hard for open models.** On OSWorld V2, where a task is all or nothing, Agent-S gives 21.3 % as the best
  open result, with Qwen3.8-27B. The same company says that its paid service reaches 73 %; we did not check how it was
  counted. So for us: short tasks in one window, not *"do my morning"*.

## Step 0: cua-driver 0.91.0 on real windows (2026-12-31, on Windows, with Qwen4 on spark-59f9)

The owner's rule: under 7 right of 10 in three of the five apps, stop. Every target was written down before the first
question. *By names*: the model chooses in the list cua-driver reads. *From a picture*: it gives a point.

| | By names | From a picture | Not there: it said so |
|---|---|---|---|
| Chrome, first test (it could answer with a sentence) | 4 of 10 on real pages, 7 of 10 on invented ones | 19 of 20 | not asked |
| Chrome, second test (it must choose, or say it cannot tell) | **10 of 10** French, **9 of 10** English | 20 of 20 | **1 of 10** |
| Windows Settings, in French | **9 of 10** | 8 of 10 | 5 of 10 by names, 4 of 10 from the picture |
| Blender 5.1.1 | **0 of 10**: only the title bar has names | 7 of 10 | 2 of 10 |
| Unreal, Twinmotion | not run: the memory was ComfyQ's | | |

- **It does not know when a thing is not there.** Trusting an answer only when the names and the picture agree keeps 10 right of 10 in Chrome and 7 of 9 in Settings, and stops 4 wrong of 6 in each. One it let through was a cross that deletes a line: enough to show, not to press.
- **A list cut at 2,000 items** lost the one real thing it missed in Chrome (1 page of 20 is longer); at 5,000 the page is read whole, in 1.5 s.
- **Opening a page of Windows Settings can write.** Without a switch pressed, *Pointeur de souris et interaction tactile* wrote `CursorColor` under `HKCU\Software\Microsoft\Accessibility`. The pointer in use did not change.
- **Presses in the background** landed 20 times of 20, then 18 of 20: one button was greyed out, one press went to the one wrong choice.
- The scripts: [`docs/spike/runs/computer-use/step0`](../spike/runs/computer-use/step0).
- **Not checked:** a person's own Chrome, a Mac with the farm's model (the owner's trial), a picture of Blender taken by Windows, real use.

## Asked a better way (2026-12-31, evening; no window)

The owner's run on a Mac (18:48, macOS 27.2.1, French): 30 names read in about 1 s, the list whole, 1 taken out; 6 right of 10, 1 wrong, 3
*"it did not choose"*. With thinking off, Qwen4 often writes the call as text (*"Click on element 27."*), and the script read tool calls only. So two
ways were compared on what step 0 had kept. **tool**: `tool_choice: required`, `click(element)` or `cannot_tell`, as in step 0's second test. **form**: no tool,
`response_format: json_schema` with a reason (160 characters at most), then the number, 0 for *not there*. Temperature 0, thinking off, one request at a
time, three runs. The words were fixed before the first question (`ask.cjs`, sha256 `f007f81d…`).

**Windows Settings**, the page *Système* in French: its 61 named things and its picture. Step 0's ten and ten, then twenty and twenty more
([`settings-more.json`](../spike/runs/show-and-tell/settings-more.json)), written after step 0's results and before they were asked. *Agree*: the picture's point falls in the rectangle of the named thing.

| | Qwen4, tool | Qwen4, form | Glimmer, tool | Glimmer, form |
|---|---|---|---|---|
| There: right, step 0's ten / the twenty more | 9 / 16 | 9 / 18 | 1 / 5 | 7 / 14 |
| There: another thing named | 1 / 4 | 1 / 2 | 0 / 0 | 0 / 3 |
| Not there: a thing named | 5 / 15 | 4 / 8 | 0 / 0 | 2 / 2 |
| *Agree*: right kept | 7 / 14 | 8 / 16 | 1 / 4 | 7 / 13 |
| *Agree*: a wrong one kept, there | 0 / 3 | 0 / 1 | 0 / 0 | 0 / 1 |
| *Agree*: a wrong one kept, not there | 2 / 6 | 4 / 3 | 0 / 0 | 2 / 2 |
| Right from the picture alone | 8 / 16 | 9 / 17 | 5 / 7 | 9 / 16 |

- **The form finds more with both models; it does not cure the guesses.** Qwen4 names *Son* for the radio, *Heure et langue* to learn a language, *Applications* to book a room.
- **The rule "agree" is worth less with the form:** 27 right become 24, 12 wrong become 7 (Qwen4); 21 become 20, 4 stay 4 (Glimmer).
- **The three runs gave the same counts everywhere: at temperature 0 they are not three measurements.** The real spread shows elsewhere: a first run, whose list had one line more, gave Glimmer 10 right of step 0's ten instead of 7, and Qwen4 3 wrong of the ten not there instead of 4.
- Glimmer often copies *"few words"* from the question as its reason. The words were not changed for it.
- Seen in the answers afterwards, so an idea and no result: trust a name only when both ways give the same one. No picture needed. Qwen4: 24 right of 30, 5 wrong of the 30 not there. Glimmer: 6 right of 30.

**Chrome.** The lists of names of the eleven real pages of tests 2 and 3 were not kept, only their pictures: names could not be asked again without a window. What could be:

| | Qwen4, tool | Qwen4, form | Glimmer, tool | Glimmer, form |
|---|---|---|---|---|
| The first test's nine pages, by names: 43 things in the list | 38 | 37 | 29 | 34 |
| 18 things of another page: it says *not there* | 7 | 17 | 18 | 17 |
| Eleven real pages, by the picture: 30 things | 30 | 28 | 29 | 29 |
| 20 things that are not on them: it says *not there* | 5 | 15 | 19 | 14 |

*Agree* is not given for these: only the middle of each thing was kept, not its rectangle.

**Which tutorial answers this question?** ([`docs-ask.mjs`](../spike/runs/show-and-tell/docs-ask.mjs), the form, 62 tutorials, 20 questions and 5 that none answers, three runs alike.)

| | Right of 20 | *None* of 5 | Seconds |
|---|---|---|---|
| Qwen4, titles and first lines (8,000 characters) | 17 | 5 | 0.7 to 1.1 |
| Qwen4, the whole text (30,000) | **20** | 5 | 1.4 to 1.6 |
| Glimmer, titles and first lines | 18 | 5 | 1.7 to 2.2 |
| Glimmer, the whole text | **20** | 5 | 3.7 |

**System Settings of a Mac.** The corrected `trial.sh` run whole on Windows with stand-ins for the Mac's programs: 10 of 10 against the stand-in farm, which proves the script and nothing of the model. Its own
question, on the list read on GitHub's Mac (macOS in English, 28 names), three runs alike: Qwen4 9 of 10 (it says *General* for the web browser), Glimmer 8 of 10. On a French list rebuilt from the owner's text and Apple's usual names, one run: Qwen4 9 of 10, Glimmer 6. **Not run on a Mac since the correction.**

## The trial of step 4: 60 new questions, and the answer is no (2027-01-01, evening; no window)

The plan's rule: a trial without product code, on new questions written before the first answer; 21 right rings of 30 or more, and 6
or fewer for the 30 things that are not there, **on both models**. Muse Glimmer 1.5 passes. Qwen4 does not. So: **no.**

| The 60 new questions, asked once | Qwen4, the way chosen | Glimmer, the way chosen | Qwen4, the plan's rule | Glimmer, the plan's rule |
|---|---|---|---|---|
| There: a right ring, of 30 (the bar: 21) | **17** | **27** | 19 | 11 |
| There: a wrong ring | 5 | 1 | 0 | 1 |
| There: no ring | 8 | 2 | 11 | 18 |
| Not there: a ring, of 30 (the bar: 6) | **0** | **0** | 2 | 3 |
| of these, the ten hard ones / the twenty easy ones | 0 / 0 | 0 / 0 | 1 / 1 | 2 / 1 |
| Seconds, middle / longest (another run beside) | 0.5 / 1.4 | 5.8 / 18.7 | 2.2 / 4.1 | 4.8 / 9.4 |
| | **no** | **yes** | no | no |

- **The guesses are gone, and Qwen4 finds too little.** The way chosen asks first what the thing is (a setting of Windows, the work of a program, or neither), and only then for the number. No ring for the 30 things that are not there, on either model: not for Chrome's first page, nor a zip file, nor the Wi-Fi of the whole house. But Qwen4 also calls five real settings *the work of a program*, gives no number for three more, and names another entry for five.
- **The plan's present rule fails too** on these questions, on both models, by what it finds (19 and 11).
- **The old questions flattered the way chosen:** 30 right of 30 on them, on both models, and 17 on the new ones with Qwen4. I wrote it after reading the answers to the old ones. That is what new questions are for.

**The way.** One request, by the names alone, no picture. The list is shorter: 25 things that can be pressed, each with its small text beside it,
instead of 61 rows. Its words are in `WAYS.plainS` of [`settings-ways.cjs`](../spike/runs/show-and-tell/settings-ways.cjs). They were committed with the questions and
the pass mark (`7f4b3f7a`) before the first new question was asked. No word of French is in it: the names come from the window.

**Qwen4's 13 misses, word for word** (the 3 of Glimmer, and those of the plan's rule, are in [`settings-trial.txt`](../spike/runs/show-and-tell/settings-trial.txt)):

| *l’endroit où l’on…* | Right | Qwen4 |
|---|---|---|
| choisit ce qui se passe quand on branche une clé USB | Bluetooth et appareils | Système |
| cache les programmes récents dans le menu qui s’ouvre avec la touche Windows | Personnalisation | Applications |
| met tout l’écran en noir et blanc | Accessibilité | Écran |
| évite que l’ordinateur redémarre tout seul en plein cours | Windows Update | Multitâche |
| ne reçoit plus d’alertes le soir après vingt heures | Notifications | Concentration (Glimmer too) |
| se sert de son téléphone comme webcam | Bluetooth et appareils | *a program* (Glimmer too) |
| change la petite photo ronde à côté de son nom | Comptes | *a program* |
| fait écrire à l’écran ce qui se dit dans une vidéo | Accessibilité | *a program* (Glimmer too) |
| baisse la musique sans baisser la voix de la visioconférence | Son | *a program* |
| lance une demi-heure de travail au calme avec un minuteur | Concentration | *a program* |
| voit toutes les polices de caractères installées sur l’ordinateur | Personnalisation | *a setting*, *Polices*, and no number |
| met tous les menus de Windows en anglais | Heure et langue | *a setting*, and no number |
| enlève le petit air que joue Windows quand il démarre | Son, or Personnalisation | *a setting*, and no number |

**Some questions could also be read as the work of a program,** and are counted as they were asked; the verdict rests on 17. Qwen4's five answers *a program* are all of that kind: [the Clock app](https://support.microsoft.com/en-us/windows/experience/focus-stay-on-task-without-distractions-in-windows) has a timer for
quiet work too, and a player lowers its own music. Each of the five is in Windows Settings all the same, and a person who asks for it must be shown it.

**The form alone,** the names and no picture, on the same new questions: Qwen4 26 right, 4 other entries, 7 rings for things not there (5 hard, 2 easy), one ring over the bar; Glimmer 14, 3 and 4. Qwen4 can find the entries, then; the way chosen stops the guesses and loses some of them.

**The old questions, for working.** 14 ways were asked on all 60 (two old, twelve new) with both models, two more on five of them with Glimmer, and 102 rules counted from their answers
([`settings-ways.txt`](../spike/runs/show-and-tell/settings-ways.txt)). Right / another entry / a ring for a thing not there, of 30:

| | Qwen4 | Glimmer |
|---|---|---|
| The form of 2026-12-31, by the names | 27 / 3 / 12 | 22 / 3 / 2 |
| What is it first, then the number | 29 / 1 / 4 | 25 / 1 / 0 |
| The same, on the short list | 29 / 0 / 0 | 26 / 1 / 1 |
| **The same, its shape asked in words and not by a schema: the way chosen** | **30 / 0 / 0** | **30 / 0 / 0** |
| The whole way down to the switch, then the number | 28 / 1 / 4 | 1 / 0 / 0 |
| A sentence on where it is really done, then what it is, then the number | 29 / 0 / 0 | 26 / 2 / 3 |
| Two requests: is it in the settings at all, without the list; then the number | 27 / 1 / 3 | 28 / 1 / 0 |
| Two requests: the form, then a question on the entry it proposed | 16 / 1 / 1 | 21 / 2 / 1 |

- **With a schema, Glimmer does not think.** It always thinks a little before it answers. Held by `json_schema`, it writes no thought at all and fills the words with *"??"*, *"X"*, *"none"*, *"few words"*; it even calls the cooking of an oven a setting of Windows. Asked for the same JSON in words, it thinks (about 230 tokens, 4 to 6 s) and answers well. Leaving its thinking on under the schema (`reasoning_effort: low`, which our gate may drop) brought no thought either. Qwen4 answers as well either way.

**Seen in the answers afterwards, so an idea and no result.** The form of 2026-12-31, its ring kept only when the way chosen says *a setting of Windows*: with Qwen4 22 right, 3 wrong, 0 for
things not there; with Glimmer 12, which loses. And Qwen4 was asked without thinking: with a little thought it was not tried on new questions. Either needs 60 other questions.

**Who wrote the questions:** an agent that was told neither the ways of asking nor any answer. I opened its file after choosing the way, but its two reports had named about twenty of the subjects to me before (the timer, the start-up tune, Chrome, a zip file…): the message of `7f4b3f7a` says it too strongly. Doubtful ones were checked on Microsoft's pages, not in a real window.

**What this does not measure:** the ring after the first one, down to the setting itself; an English Windows; another page than *Système*, or its lower half (the list stops at *Multitâche*); a real window, with the ring drawn on it; a question typed as
a person types it (*"Je voudrais que tous les menus de Windows soient en anglais"*: the 60 were asked as *"l’endroit où l’on…"*, like the old ones); a second asking of the same question.
