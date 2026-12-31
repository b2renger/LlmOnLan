# COMPUTER_USE_PLAN: show and tell. LlmOnLan shows you where to click, in its own window and in the system's settings

**Status: waits for the owner's answers to the four questions below (written 2026-12-31, evening). Nothing is built.** The owner, 2026-12-31 (18:34): *"We should continue to use cua for settings, and mayb for questions in our own app, it could be a good way to show and tell for the tutorials."* Web pages are another plan: Playwright MCP, for LOL Vibe ([VIBE_BROWSER_PLAN](VIBE_BROWSER_PLAN.md)).

## The answer

- **In our own app, we do not need cua.** LlmOnLan knows its own buttons. Each step of a tutorial gets a button, **Show me**: the app opens the right tab and draws a ring around the real button. It works the same on Windows and on a Mac, downloads nothing and sends nothing. **This goes first.**
- **LOL Chat is the exception.** Its page is Open WebUI, which we never reach into. There, the tutorial's picture shows the place.
- **In the system's settings, we use cua.** You ask, the settings open, a ring shows the entry. **You** click. Windows first, then the Mac, after your trial.
- **It never presses.** You have approved no press, so there is none in this plan.

## What step 0 measured (2026-12-31)

| Ten things to find, by the names of the buttons | Right | Your rule: 7 of 10 |
|---|---|---|
| Chrome (second test) | 10 of 10 French pages, 9 of 10 English | passes |
| **Windows Settings, in French** | **9 of 10** | **passes** |
| Blender | 0 of 10: it gives no names | does not pass |
| Unreal, Twinmotion | not run | not known |

When a thing is **not** in the settings, it says so only 5 times of 10. [The page](../reports/2026-12-31-1811-the-window-trial.html) · [the figures](../research/COMPUTER_USE_2026-12-31.md) ▸ *Step 0*.

## 1. Our own app: a ring for the tutorials

**What you see.** You read a tutorial. Beside the step *"Press Redo this shot"* there is **Show me**. You press it: LOL Motion comes, with an orange ring and the step's number around the real button, the same ring as on the tutorial's picture. The ring goes when you press the button, or with Escape.

- **The Docs in their own window:** they stay beside the app, and the ring appears in the app.
- **The Docs in their tab:** the app shows the other tab, so the step's sentence comes along on a small card, with **Next** and **Back to the tutorial**.

**How many steps can have a ring?** Counted by reading each step and its code: the 62 tutorials of the next client, 268 steps.

| The step points at | Steps | |
|---|---|---|
| **one thing of our own window** | **184** | in 52 of the 62 tutorials |
| something in Open WebUI | 40 | see 2 |
| another program, a website, or the page the agent made | 14 | no ring |
| nothing to press (wait, read, look) | 30 | no ring |

Of these 184:

| What must be open first | Steps | |
|---|---|---|
| nothing: the right tab (22), or a page of Preferences (10) | **32** | **step 1** |
| your own film, project or graph, a menu, or the right moment | **136** | step 2 |
| a box inside a graph, where you can have several alike | 16 | not in the plan: LOL Computer's lessons already point at boxes |

**When the thing is not there** (no film open, no ComfyQ on this farm), there is no ring. The card says what is missing: *"Open a film first."*

**Are the names of the buttons in our code stable?** The script that takes the tutorials' pictures already has a ring for 150 of the 184 (matched by the number of the step). The 109 names it used in v0.2.34 are all still in the code; but that is only one day of changes. So a test looks for every name at each build, and the pictures' script presses **Show me** at each release.

**What exists, and is used again:** LOL Computer's *Show me*, which moves to a box and lights it (`computer/tutorial/rail.mjs`, `reveal` in `graph/canvas.mjs`); the ring of the pictures (`test/docs-pictures/run.cjs`); the messages between the Docs window and the main window (`docsWindow.ts`). That file has one message to open a tab. It gets one more: *show step 3 of tutorial 18*. The Docs window sends a number, never the name of a button.

**One difficulty:** the Docs window stays in front, at the top right. That is where the gear and the farm's name are. When it covers the ring, it moves to the other side.

### A question typed in the Docs

*"Where do I change the voice?"* Today the search answers **Nothing found**: it wants every word to be in the tutorial. Short searches often work (*print in 3D*, *move my data*); whole sentences do not. It works on this computer alone, and sends nothing.

I wrote twenty questions as a teacher asks them, ten in French and ten in English, and then ran them once (I had tried fourteen others on the search before):

| | The right tutorial comes first |
|---|---|
| The search of today | **0 of 20** |
| A better search, without a model | 7 of 20 (in the first three: 11) |
| The farm's model | **not measured yet** |

The tutorials are in English and many questions are in French: this is work for a model. It would get the question and the text of the tutorials (24,000 characters), and give back a tutorial and a step, or *"no tutorial for that"*. Then **Show me** does the rest. It sends something new, so it needs sentence A.

If you say no to this, or if the trial fails, the Docs get a smaller field for step 4 alone: *"What do you look for in the settings?"*

## 2. LOL Chat: its page is Open WebUI

We may not put a script or a style in that page. 40 steps are there: **+**, *Web Search*, *New Chat*. Two ways are left.

- **The picture only.** *Show me* opens LOL Chat, and the card shows the tutorial's picture, with its ring. The picture is taken in the real Open WebUI. 18 of the 40 steps have their ring in a picture today.
- **cua reads our own window from outside,** as a screen reader for blind people does, and a ring is drawn over it.

**Does the second way break the rule?** It can be argued both ways, so you decide.

| It does not | It does |
|---|---|
| Nothing in Open WebUI changes: no script, no style, no call. | The rule says that we touch it *only* through its settings and its admin API. Reading its page is another door. |
| It is a layer of our own app, as you asked on 2026-11-05. | It depends on the names inside its page. If they change, the ring is wrong. |
| No name is written in our code, so a new version asks no work of us. | It reads the whole conversation on the screen, and sends it to the farm's model again. |

And in practice: the program to download and, on a Mac, the permission, only to point at a **+**. **I recommend the picture only.**

## 3. The system's settings, with cua

**What you see, on Windows:**

1. In the Docs you ask: *"Où est-ce que j'allume l'éclairage nocturne ?"* No tutorial says it, so the Docs propose **Show me in Windows Settings**.
2. The first time, a page says what is read and what is downloaded (sentence B). You press **Install (27 MB)**, once.
3. Windows Settings opens. A bar says: *"LlmOnLan reads this window. Stop."*
4. A ring appears around **Écran**: *"I think it is here."* You click. The page changes, LlmOnLan reads it again, and the ring goes to **Éclairage nocturne**. In the trial, one answer took a little over a second.
5. **Stop**, or closing the settings, ends it.

**Which window?** You have none to choose: LlmOnLan opens the settings, and reads that window and no other.

**When the thing is not there:** the model is asked twice, once with the names and once with a picture of the window. The ring comes only when both agree. If not, it says: *"I'm not sure. Try the search box of the settings."* With the trial's figures:

| | Without this rule | With it |
|---|---|---|
| Ten things that are there: a right ring | 9 | 7 |
| Ten things that are not there: a wrong ring | 5 | 2 |

**These figures are for the first ring only,** on the first page. The rings after it, down to the setting itself (*Éclairage nocturne* above), are not measured: in the trial I counted the right page as arrived, and the model chose only among the entries I allowed. Step 4 measures the last ring.

**French or English Windows:** our program holds no word of either language: the names come from the window. Only a French Windows was tried.

**On a Mac:**

- macOS asks you to allow **CuaDriver** in *Privacy & Security ▸ Accessibility*. That permission is wide: with it, the program could read and press in every app. LlmOnLan starts it with [a list of what it may do](https://github.com/trycua/cua/blob/cua-driver-rs-v0.91.0/docs/content/docs/cua-driver/guides/permissions.mdx): read System Settings, and nothing else. Pressing is not on the list.
- CuaDriver stays an app of its own, signed by its maker. Inside LlmOnLan, which has no paid signature, the permission would be lost at each update.
- **The second check, with a picture, needs a second permission** (*Screen Recording*). With the names alone, expect what the first column above says: about 5 wrong rings of 10 for things that are not there, not 2. And if that permission is given to LlmOnLan, it is lost at each update. With your Mac's figures, you choose: one permission, or two.
- **Two promises are not checked on a Mac.** Its Mac version does not mark the password fields: our code must take them out. And its usage reports could come back on when it starts as an app of its own. Step 5 checks both before sentence B is used there.
- All this is read in its code and its documentation, not run. Your trial comes before.

**The program:** cua-driver 0.91.0, free (MIT). On Windows 27 MB to download, 71 MB on the disk; on a Mac 62 MB to download. It is not put in our installer: most people will never ask for it. It is fetched at the first use, at one fixed version, and its fingerprint is checked. Its usage reports are on by default: we switch them off before its first start. **On Windows it never takes the picture:** LlmOnLan does, because when cua-driver cannot, it copies what is on the screen at that place, whatever it is.

**What stays when you remove LlmOnLan:** our Windows uninstaller leaves the app's data folder, and cua-driver would be in it. So Preferences gets **Remove**, which deletes it. On a Mac you also take CuaDriver off the list of permissions: LlmOnLan opens that page for you.

**To know before you say yes:** in the trial, a value was written (the colour of a custom pointer) at the moment a page of Windows Settings was opened, with no switch pressed. I saw it once. I think that Windows writes it for anybody who opens that page; I did not prove it. Here, you open the pages yourself.

**A lighter way exists on Windows:** it has [a link for each page of its settings](https://learn.microsoft.com/windows/apps/develop/launch/launch-settings). The model would choose the page, and you would press **Open it**. Nothing to download, nothing read on the screen. But no ring. It is not tried.

## The privacy sentences to approve

They replace the two at the end of the trial's page. **The ring of a tutorial sends nothing, so it needs none.**

**A. A question in the Docs:**

> When you press **Ask** in the Docs, your question and the text of LlmOnLan's tutorials go to the farm's model, which finds the right one. The farm keeps nothing, and LlmOnLan does not keep the question. The search box of the Docs stays on this computer.

**B. The system's settings, and the program:**

> When you ask LlmOnLan to show you something in the settings of your computer, it reads the window of Windows Settings, or of System Settings on a Mac, until you press Stop or close it: the names of its pages, buttons and switches, and the text it shows. That can be the names of your Wi-Fi networks, of your devices and of your programs. On Windows it also takes a picture of that window. All this goes to the farm's model with your question. Your account's name, your e-mail address, this computer's name and the password fields are left out of the text, and covered in the picture. A password shown in clear in that window cannot be recognised, and would go too. LlmOnLan reads no other window, presses nothing, and keeps nothing of what it read. The farm keeps nothing.
>
> The first time, LlmOnLan downloads the program cua-driver from its maker's page on GitHub, at a fixed version, and checks it. Its usage reports are switched off.

## Steps

| | What | Size | Needs | Done when |
|---|---|---|---|---|
| **1** | **Show me**, on the 32 steps that need nothing open | **S** | question 1 | In the real client, each of the 32 puts its ring on the right thing, from the tab and from the Docs window, in light and in dark; it goes with a press or with Escape; no request leaves. You try five of them on your Mac. |
| **2** | The 136 others; the picture for LOL Chat | **M** | questions 1 and 2 | The same, with a film, a project and a graph open. With nothing open, each says what to open first. |
| **3** | A question in the Docs | **S** | question 3 | First a trial without any product code. **The right tutorial for 16 of the 20 questions or more; if not, we stop** and keep the better search, on this computer. Then: for five questions with no tutorial, it says so at least four times. |
| **4** | Windows Settings | **M** | question 4; the field for the question (step 3, or the smaller one) | The trial's twenty questions, again, in the real client. For the ten things that are there, **the last ring is on the setting itself 7 times or more**; for the ten that are not, 2 wrong rings or fewer. The ring is in its place on a second screen and with text at 150%. Stop ends it in a second. A password field is in neither the text nor the picture we send. The same on an English Windows. |
| **5** | System Settings, on the Mac | **M** | your trial, 7 of 10 or more | The same twenty, on your Mac: 7 right rings of 10 or more; for the wrong ones, the number you accept with one permission, or 2 with two. A password field is not sent. No usage report leaves. The permission is still there after an update of LlmOnLan. |

The tests: 1 and 2, a unit test that looks for each button in the code, and the pictures' script, which presses **Show me** and compares the ring with the place it finds by itself. 3, the [twenty questions](../spike/runs/show-and-tell/questions.json). 4, the [bench of step 0](../spike/runs/computer-use/step0).

## Not in it

Any press by the program · other windows than the settings · Blender, Unreal, Twinmotion (no names; they have tools of their own) · the same question asked from LOL Chat: the Docs first.

## Four questions

1. **The ring in our own app, steps 1 and 2: do we build it?** *I recommend yes, first. It downloads nothing and sends nothing.*
2. **In LOL Chat: the tutorial's picture only, or may cua read our own window?** *I recommend the picture only.*
3. **A question in the Docs goes to the farm's model, with sentence A?** *I recommend yes; the trial of the twenty questions comes before any code.*
4. **The system's settings with cua, with sentence B: Windows first, then your Mac after your trial?** *I recommend yes, after steps 1 to 3. On the Mac, one or two permissions is a choice for later, with your figures.*

**Without an answer, nothing is built.**

## Not checked

The ring itself, in the live app: the places are read in the code. The farm's model on the twenty questions. A ring drawn over Windows Settings: the trial found the places and drew them on pictures. An English Windows. Anything of cua on a Mac with the farm's model.

Counts and scripts: [show-and-tell](../spike/runs/show-and-tell). The first version of this plan, wider (any window, then presses), is in git at `e3769570`.
