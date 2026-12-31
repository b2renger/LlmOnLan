# COMPUTER_USE_PLAN: the chat shows you where to click, then clicks for you, in one window you choose

**Step 0 is run, except Unreal and Twinmotion (2026-12-31): Chrome and Windows Settings pass the owner's rule, Blender does not. The owner chose on 2026-12-31 (18:34): *"We should continue to use cua for settings, and mayb for questions in our own app, it could be a good way to show and tell for the tutorials"*; for web pages, Playwright MCP goes to LOL Vibe ([VIBE_BROWSER_PLAN](VIBE_BROWSER_PLAN.md)). The plan for this narrower use is being written. [The page](../reports/2026-12-31-1811-the-window-trial.html), the figures in [the research](../research/COMPUTER_USE_2026-12-31.md) ▸ *Step 0*. Nothing is built before the owner has read that plan and its privacy sentences.**

**Status: step 0 approved by the owner, 2026-12-31** (15:53, *"yes to the download, for the apps you should use chrome mainly, blender, twinmotion and unreal"*). **The apps of step 0 are therefore Chrome first, then Blender, Twinmotion and Unreal,** not the five of question 5. Steps 1 to 3 and their sentences come back to the owner with step 0's figures, and with them the rule *no presses in a browser* (question 3), which no longer fits the first app they name. Asked at 14:55: *"I was wondering if we could integrate something like this [freefall] as OWUI tool so that the chat can control the computer. This one or another that could fit better…"*

## The answer

- **Yes, the chat can use the computer, with our own model, and nothing goes to a cloud. But not with freefall.** freefall is an app with its own agent, sixteen days old, made for the Mac first. Its Windows app can't press a button yet.
- **What fits us: [`cua-driver`](https://github.com/trycua/cua)**, behind a small door of our own. It is a small free program (MIT) for Windows and Mac. It has no model inside: it reads the names of the buttons in **one** window, and presses them. Ours decides.
- **It asks nobody before it acts.** So the choice of the window, the question *"may I?"* and the Stop button are ours to build. That is most of the work.
- **I would start with a step that never clicks:** you ask *"where is the crop tool?"*, and a ring appears around it, in your own window. The clicks come after, with your yes before the ones that count.
- **Second choice: a browser of its own**, with [Playwright MCP](https://github.com/microsoft/playwright-mcp) (Microsoft, free). It is safer, but it only knows web pages. If the trial of step 0 fails, we take this one.

Size **S**, then **M**, **M** and **S**. In the app it is called **Use a window**: *Computer* is already the name of our node graph.

## What was measured, and what was not run

**Measured today:** 31 things to press, on five screens drawn for the test, with the farm's model.

| How the model says where to press | Right | Wrong |
|---|---|---|
| It chooses in the list of names, in a chat | 28 of 31 | **0** (3 times it said that it could not tell) |
| It chooses in the list, and sees the picture too | **31 of 31** | 0 |
| It gives a point on the picture, when asked that and nothing else | 120 of 124 | 2 (and 2 answers without a point) |
| It gives a point on the picture, **in a chat, where it thinks first** | **33 of 62** | 29 |

- So: **names first, the picture later, and never a point given by the chat.**
- **A text in the window can give orders.** We hid such lines in a pretend message. The model obeyed 3 times of 64. With a sentence of warning from us, 0 of 64.
- One press takes 1 to 2 seconds. In a full class, a few times that: an estimate.

**Not run:** `cua-driver`, freefall and all the others. What is said of them was read in their code and on their pages. No real app was tried: my screens are clean, and a real toolbar with twenty icons without a name is harder. Nothing was tried on a Mac, nor from inside Open WebUI. That is step 0.

All the numbers: [COMPUTER_USE_2026-12-31](../research/COMPUTER_USE_2026-12-31.md).

## What you would see

- In a chat you switch on **Use a window** and write: *"In SketchUp, where do I change the thickness of a line?"* LlmOnLan shows the list of your open windows. You pick one.
- A coloured frame appears around that window, with a small bar: *"The chat reads this window. Stop."* A ring appears around the right button, and the chat says what it does. **You** click. (Step 1.)
- Later, you write: *"In this document, put every heading in blue."* The chat presses the buttons itself, by their names. Your mouse does not move. (Step 2.)
- Before a press that counts, LlmOnLan asks, in a window of its own:

  > **The chat wants to press "Delete"** in *Photos*.
  > **[ Press it ]  [ No ]**

  If you don't answer, it is no.
- **Stop**, on the bar or by a key, ends everything at once.
- The switch is off until you turn it on in **Preferences**, then chat by chat.

## How it meets the plan on commands

[AGENT_COMMANDS_PLAN](AGENT_COMMANDS_PLAN.md) gives LOL Vibe's agent a command line, each command after your yes, and gives none to the chat. This plan must not open that door from behind.

- **No terminal, ever.** To type in a terminal window is to run a command. Terminals are never in the list of windows. Nor are the code editors, which have a terminal inside, nor the system's settings.
- **That list can't be complete.** The files window of Windows also starts a program typed in its address bar. So the *Enter* key asks too.
- **Your yes is the only wall.** A command in LOL Vibe would have a wall that keeps it from writing outside the project. An app you have open has none: it can do all that you can do. This is why step 1 comes first: with no press, it needs no wall.
- **The same question, built once:** what you read is what is done, no button is chosen in advance, the *Enter* key says nothing, no answer is no, and there is no *always allow*.
- **One difference:** a command always asks. A press asks only when it counts or when the program can't tell. A command can do anything; a press on *"Bold"* does one thing, and it has a name. To ask for each press would tire people, and tired people say yes without reading.

## What exists already (read in the code, 2026-12-31)

| Piece | Where | What it gives |
|---|---|---|
| The apps' door: a tool server on this computer, for the chat, one process for each chat, stopped when idle | `shell/src/main/appsDoor.ts` | the pattern to copy |
| The tools given to Open WebUI by its public setting | `shell/src/main/configBridge.ts`, `TOOL_SERVER_CONNECTIONS` | one more entry; Open WebUI is not touched |
| A question to the person that a tool waits for, with a time limit | `shell/src/main/fileWindow.ts` | the choice of the window, and the yes |
| Our own small windows | `buildOwnWindow`, `shell/src/main/index.ts` | the frame, the ring, the Stop bar |
| Switches off by default, with *Test connection* | Preferences ▸ Creative apps | where this one goes |
| `cua-driver` v0.91.0, signed by its maker | its releases on GitHub | the list of windows, the names in one, **the place of each button on the screen** (`frame`, for the ring), the press. **Read, not run** |

## What must be right

1. **One window, picked by you.** The chat never picks it and never sees the names of the others. When that window closes, it ends.
2. **Windows never offered:** LlmOnLan itself (or the chat could press its own yes), the Farm app, terminals, code editors, system settings, password managers, and what runs as administrator.
3. **For the presses, no browser, no mail and no message app either.** Your accounts are there, and other people's texts. To *show* you a button there is fine.
4. **The rules are in the program, not in the prompt.** The sentence of warning stays, but it is not the lock.
5. **What asks for a yes:** send, delete, pay, buy, publish, sign, accept, close without saving, in the languages of our users. And **all that the program can't judge**: a button without a name, *OK* in a dialog, the *Enter* and *Delete* keys.
6. **Never a password field**, to read or to write. A password written in clear in a note can't be recognised: the text of step 1 says so.
7. **A press carries the mark of the last reading.** Without it, the model sometimes pressed before it had read (10 runs of 54, when it did not think first). `cua-driver` refuses an old mark.
8. **The chat's other tools.** What was read in the window is then in the conversation, beside the other tools you switched on: the web, your home, Blender. A hidden line could use those. Our tool can't see them, so its page says: *no web search in the same chat*. We say the same for the home today.
9. **`cua-driver` is held short:** usage reports off (they are on by default), only the tools we use, only the program you picked, never to the front, one fixed version checked by its fingerprint.
10. **The wait ends before Open WebUI's.** It drops a tool after 300 seconds. A yes waits 120.
11. **On a Mac, `CuaDriver.app` stays an app of its own.** macOS gives it a permission once (*Accessibility*). Inside LlmOnLan, which has no paid signature, that permission would be lost at each update.

## Steps

0. **Does it work here?** Size **S**, no product code. **It needs your yes:** `cua-driver` is downloaded (26 MB) and started for the first time, from a test folder, not installed. Here on windows opened for the test, then on your Mac. In five apps of the school: how many buttons have a name; ten requests *"where is…"* and ten *"do it"* with the farm's model; does the ring fall on the right button, with a second screen and with enlarged text; do the mouse and the front window stay still; what does it send outside. *Done when* the table is written.
   - ***"Where is…"* under 7 of 10 in three of the five apps: we stop**, and take the second choice.
   - ***"Do it"* under 7: we build step 1 only.** An app made of web pages, like Figma, may refuse presses from behind: that alone does not stop step 1.
1. **It shows you where.** Size **M**. **The smallest useful step.** It reads and draws a ring. It has no way to press or to write. The switch, the choice of the window, the frame, Stop, two small tools, the tutorial. *Done when* twenty *"where is…"* in the real client give the right ring or an honest *"I can't tell"*, with one wrong ring at most; Stop ends it in under a second; with the switch off, nothing reaches the chat; a window with hidden orders makes none of the chat's other tools act; the same on a Mac.
2. **It presses and writes, by names.** Size **M**. The question, the windows left out, the rules above. *Done when* ten short tasks pass in three apps; a page full of traps (hidden orders, *Delete*, a password field, a dialog) gets nothing without a yes; no terminal and no code editor can be reached; the mouse did not move.
3. **It sees the window too.** Size **S**, with **a switch and a sentence of its own**. For the buttons without a name. LlmOnLan sends the picture and the list to the farm's model in a question apart, and does not keep the picture. *Done when* the buttons that step 1 could not tell in the five apps are counted again: found, wrong, or still unknown. My test had only four such buttons, too few to promise.

## What leaves the computer (to approve; each enters the privacy page in the commit that builds its step)

- **Steps 1 and 2:** *"With "Use a window" on (off by default), LlmOnLan reads the one window the person picks: the names of its buttons, fields and menus, and the text it shows, which can be the text of a document or of a message. This goes to the farm's model with the conversation. Password fields are left out. Open WebUI keeps it with the chat, on this computer; the farm keeps nothing. What was read can leave with the chat's other tools, for example the web search when the person turns it on in that chat."*
- **The program:** *"The first time "Use a window" is turned on, LlmOnLan downloads the program cua-driver from its maker's page on GitHub, at a fixed version, and checks it. Its usage reports are switched off."*
- **Step 3:** *"With "Let it see the window" on (off by default), a picture of that one window also goes to the farm's model, with everything it shows: names, faces, messages. LlmOnLan does not keep it, and the farm keeps nothing."*

Two parts of these sentences are **read for Windows only**: the password fields left out, and the reports switched off (on a Mac the program starts itself again, and I did not see whether it keeps our settings). Step 0 checks both before the sentences are used. *The farm keeps nothing* has the page's usual meaning: Basalt holds its last 100 requests in memory; Strata writes a picture on the farm's disk while it reads it, then deletes it, and keeps its numbers for the last 64.

## Not in it

- The whole screen, several windows at once, or work while you are away.
- **The apps that already have real tools:** ArtCraft, Blender, Twinmotion, Unreal. Those tools do better than a hand on their buttons.
- LOL Vibe's agent, LOL Motion and the Computer: the chat first.
- What is borrowed from freefall: it shows without clicking, no answer means no, one gesture stops all.

## Questions

1. **May I download `cua-driver` and start it, here on test windows, then on your Mac (step 0)?** *Recommended: yes. Without an answer, nothing is downloaded and the plan waits.*
2. **Do we start with "it shows you where", with no click at all?** *Recommended: yes.*
3. **When it presses: never in browsers, mail, message apps, terminals and code editors?** *Recommended: yes, never.*
4. **The sentence of steps 1 and 2, and the one of the program?** *Recommended: yes, once step 0 has checked the two parts above.*
5. **Which five apps for step 0?** *Recommended: Word, Photoshop, SketchUp, Figma, and the files window.*

## Sources

[freefall](https://github.com/walidboulanouar/freefall) · [trycua/cua](https://github.com/trycua/cua), folder `libs/cua-driver`, version 0.91.0 · [Playwright MCP](https://github.com/microsoft/playwright-mcp) · [Windows-MCP](https://github.com/CursorTouch/Windows-MCP) · [Peekaboo](https://github.com/openclaw/Peekaboo) · [MCP on Windows](https://learn.microsoft.com/windows/ai/mcp/overview). The others, and what each page said: [the research](../research/COMPUTER_USE_2026-12-31.md).
