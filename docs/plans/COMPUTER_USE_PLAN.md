# COMPUTER_USE_PLAN: show and tell. LlmOnLan shows you where to click, in its own window and in the system's settings

**Status: approved by the owner, 2027-01-01** (17:16, yes to the four questions below), in the plan's order; the computer's settings (sentence B) only if their trial passes, Windows first. **Steps 1, 2 and 3 are built** (2027-01-01, released in v0.2.39; what was checked: DEVLOG, that day). Step 4 has not begun: its trial comes first. The owner, 2026-12-31 (18:34): *"We should continue to use cua for settings, and mayb for questions in our own app, it could be a good way to show and tell for the tutorials."* Web pages are another plan: Playwright MCP, for LOL Vibe ([VIBE_BROWSER_PLAN](VIBE_BROWSER_PLAN.md)).

## The answer

- **In our own app, we do not need cua.** LlmOnLan knows its own buttons. Each step of a tutorial gets a button, **Show me**: the app opens the right tab and draws a ring around the real button. It works the same on Windows and on a Mac, downloads nothing and sends nothing. **This goes first.**
- **LOL Chat is the exception.** Its page is Open WebUI, which we never reach into. There, the tutorial's picture shows the place.
- **In the system's settings, we use cua.** You ask, the settings open, a ring shows the entry. **You** click. Windows first, then the Mac. **This part is not good enough yet:** for things that are not there, it still shows too many wrong rings.
- **It never presses.** You have approved no press, so there is none in this plan.

## What is measured (2026-12-31)

| Ten things to find, by the names of the buttons | Right | Your rule: 7 of 10 |
|---|---|---|
| Chrome (second test) | 10 of 10 French pages, 9 of 10 English | passes |
| **Windows Settings, in French** | **9 of 10** | **passes** |
| System Settings, on your Mac, in French | 6 of 10 | does not pass yet: see below |
| Blender | 0 of 10: it gives no names | does not pass |
| Unreal, Twinmotion | not run | not known |

[The page of the trial](../reports/2026-12-31-1811-the-window-trial.html) · [all the figures](../research/COMPUTER_USE_2026-12-31.md) ▸ *Step 0* and *Asked a better way*.

**What your run on the Mac proves (18:48):** reading works on a real Mac. 30 names in about a second, the list whole, one row taken out before anything was sent; no connection seen, no file written, nothing left running, the folder deleted.

**What it does not prove:** that the answers are good enough. Three of the four misses say *"it did not choose"*. We think that this was our fault: the model often writes its choice in a sentence, and our script read only presses. Asked a better way, Qwen4 finds 9 of 10 on a French list rebuilt from your text, and 9 of 10 on the English list of GitHub's Mac. **Neither is your list, so your 7 of 10 is still to be passed on your Mac.** The script is corrected; it runs again at step 5. You have nothing to run now. The ring, and the pages after the first, were not tried on a Mac.

**The better way.** Step 0 asked the model to press one name of the list, or to press *"I cannot tell"*. Now it fills in a small form: the reason in a few words, then the number, 0 for *"not there"*. I asked again, on the list and the picture kept from step 0, both ways, to both models of the farm. To the ten things of step 0, and its ten that are not there, I added twenty of each, written before they were asked.

| Windows Settings, first page, in French | Qwen4, step 0's way | **Qwen4, the form** | Glimmer, step 0's way | **Glimmer, the form** |
|---|---|---|---|---|
| 30 things that are there: a right ring | 25 | **27** | 6 | **21** |
| the same: a wrong ring | 5 | **3** | 0 | **3** |
| 30 things that are not there: a wrong ring | 20 | **12** | 0 | **4** |

- **The form finds more, with both models.** With step 0's way, Glimmer says *"I cannot tell"* nearly every time.
- **It does not solve the other problem.** Asked for the radio, Qwen4 still shows *Son*; asked to learn a language, *Heure et langue*.
- **The result depends on the farm's model.** And ten questions are few: when one line was taken out of the list, Glimmer went from 10 right to 7 on the same ten.

## 1. Our own app: a ring for the tutorials

**What you see.** You read a tutorial. Beside the step *"Press Redo this shot"* there is **Show me**. You press it: LOL Motion comes, with an orange ring and the step's number around the real button, the same ring as on the tutorial's picture. The ring goes when you press the button, or with Escape.

- **The Docs in their own window:** they stay beside the app, and the ring appears in the app.
- **The Docs in their tab:** the app shows the other tab, so the step's sentence comes along on a small card, with **Next** and **Back to the tutorial**.

**How many steps can have a ring?** Counted by reading each step and its code: the 62 tutorials of client v0.2.38, 268 steps.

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

**Are the names of the buttons in our code stable?** The script that takes the tutorials' pictures already has a ring for 152 of the 184 (matched by the number of the step). The 109 names it used in v0.2.34 are all still in the code; but that is only one day of changes. So a test looks for every name at each build, and the pictures' script presses **Show me** at each release.

**What exists, and is used again:** LOL Computer's *Show me*, which moves to a box and lights it (`computer/tutorial/rail.mjs`, `reveal` in `graph/canvas.mjs`); the ring of the pictures (`test/docs-pictures/run.cjs`); the messages between the Docs window and the main window (`docsWindow.ts`). That file has one message to open a tab. It gets one more: *show step 3 of tutorial 18*. The Docs window sends a number, never the name of a button.

**One difficulty:** the Docs window stays in front, at the top right. That is where the gear and the farm's name are. When it covers the ring, it moves to the other side.

### A question typed in the Docs

*"Where do I change the voice?"* Today the search answers **Nothing found**: it wants every word to be in the tutorial. Short searches often work (*print in 3D*, *move my data*); whole sentences do not. It works on this computer alone, and sends nothing.

I wrote twenty questions as a teacher asks them, ten in French and ten in English, before I ran them (I had tried fourteen others on the search before). Then five that no tutorial answers, for the model only (*"how do I change my password"*).

| | The right tutorial comes first | No tutorial: it says so |
|---|---|---|
| The search of today | **0 of 20** | |
| A better search, without a model | 7 of 20 (in the first three: 11) | |
| The farm's model, with the titles and their first line | 17 of 20 (Qwen4), 18 of 20 (Glimmer) | 5 of 5 |
| **The farm's model, with the whole text of the tutorials** | **20 of 20, both models** | **5 of 5, both models** |

The bar I had written in this plan before was 16 of 20, and 4 of 5: it passes. An answer takes about 1.5 seconds with Qwen4, and 4 with Glimmer. The model gets the question and the text of the tutorials (30,000 characters), and gives back a tutorial, or *"no tutorial for that"*. Then **Show me** does the rest. It sends something new, so it needs sentence A.

**Not measured yet:** the right *step* of the tutorial. If step 3 finds that it is wrong too often, the Docs open the tutorial at its top.

If you say no to this, the Docs get a smaller field for step 4 alone: *"What do you look for in the settings?"*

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
4. A ring appears around **Écran**: *"I think it is here."* You click. The page changes, LlmOnLan reads it again, and the ring goes to **Éclairage nocturne**. One answer takes about two seconds with Qwen4, and four with Glimmer.
5. **Stop**, or closing the settings, ends it.

**Which window?** You have none to choose: LlmOnLan opens the settings, and reads that window and no other.

**When the thing is not there:** the model is asked twice, once with the names and once with a picture of the window. The ring comes only when both agree. If not, it says: *"I'm not sure. Try the search box of the settings."* With the form, on the 30 things that are there and the 30 that are not:

| | Qwen4 alone | Qwen4, with this rule | Glimmer alone | Glimmer, with this rule |
|---|---|---|---|---|
| Things that are there: a right ring | 27 | **24** | 21 | **20** |
| the same: a wrong ring | 3 | **1** | 3 | **1** |
| Things that are not there: a wrong ring | 12 | **7** | 4 | **4** |

On the ten and ten of step 0 alone, Qwen4 with this rule: 8 right rings (7 with step 0's way), and 4 wrong ones for things that are not there (2 with step 0's way).

**Step 4's trial was made on 2027-01-01, on 60 new questions, and it is not passed:** Qwen4 puts the right ring on **17** of the 30 things that are there (21 are needed), Muse Glimmer on 27. By the names alone, in one question that first asks what the thing is, neither shows a ring for any of the 30 things that are not there. The rule above (names and picture agree) does not pass either: 19 and 11. So no ring is built in Windows Settings, and sentence B is not used. What comes instead is the lighter way, at the end of this section; it needs its own trial ([the trial](../research/COMPUTER_USE_2026-12-31.md), last section).

**Before that trial, the bar was not passed either.** It is 7 right rings of 10 or more, and 2 wrong of 10 or fewer for things that are not there; for thirty, that is 21 and 6. Qwen4 finds enough (24), but shows 7 wrong rings: one too many, and 4 of them on the first ten questions. Glimmer finds 20, one too few, and shows 4 wrong rings. I leave the bar where it is: step 4 begins with a trial, without product code, that must pass it.

**These figures are for the first ring only,** on the first page. The rings after it, down to the setting itself (*Éclairage nocturne* above), are not measured: in the trial I counted the right page as arrived, and the model chose only among the entries I allowed. Step 4 measures the last ring.

**French or English Windows:** our program holds no word of either language: the names come from the window. Only a French Windows was tried.

**On a Mac:**

- macOS asks you to allow **CuaDriver** in *Privacy & Security ▸ Accessibility*. That permission is wide: with it, the program could read and press in every app. LlmOnLan starts it with [a list of what it may do](https://github.com/trycua/cua/blob/cua-driver-rs-v0.91.0/docs/content/docs/cua-driver/guides/permissions.mdx): read System Settings, and nothing else. Pressing is not on the list.
- CuaDriver stays an app of its own, signed by its maker. Inside LlmOnLan, which has no paid signature, the permission would be lost at each update.
- **The second check, with a picture, needs a second permission** (*Screen Recording*). With the names alone, expect what the columns *alone* say above: with Qwen4, about 4 wrong rings of 10 for things that are not there. (The trial of 2027-01-01 asks better and no longer guesses, 0 wrong of 30 on a French Windows: the picture is not what is missing, Qwen4 finds too few. Not tried on a Mac.) And if that permission is given to LlmOnLan, it is lost at each update. With your Mac's figures, you choose: one permission, or two. An idea to try first at step 5, because it needs no picture: ask twice by the names, in the two ways, and trust only the same answer (I saw it in the answers afterwards: good with Qwen4, bad with Glimmer).
- **Two promises are not checked on a Mac.** Its Mac version does not mark the password fields: our code must take them out. And its usage reports could come back on when it starts as an app of its own. Step 5 checks both before sentence B is used there.
- These points are read in its code and its documentation, not run. Your trial ran the program from Terminal, with Terminal's own permission: reading works, and that is all it says.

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
| **3** | A question in the Docs | **S** | question 3 | The trial is done and passed (20 of 20, 5 of 5). In the real client: the same 25 questions, 16 of 20 or more and 4 of 5 or more, on both models. **The ring is on the right step for 14 of the 20 or more; if not, no step:** the tutorial opens at its top. |
| **4** | Windows Settings. **Trial made on 2027-01-01: not passed, we stop here** | **M** | question 4; the field for the question (step 3, or the smaller one) | **First a trial, without product code, on new questions written before the first answer: 7 right rings of 10 or more, and 2 wrong of 10 or fewer for things that are not there, on both models. If not, we stop, and I bring you the lighter way** (the links, at the end of section 3). Then, in the real client, the same with the last ring, on the setting itself. The ring is in its place on a second screen and with text at 150%. Stop ends it in a second. A password field is in neither the text nor the picture we send. The same on an English Windows. |
| **5** | System Settings, on the Mac. **Waits for step 4, which did not pass** | **M** | step 4; then your trial again, with the corrected script: 7 of 10 or more | The same questions, on your Mac: 7 right rings of 10 or more; for the wrong ones, the number you accept with one permission, or 2 with two. A password field is not sent. No usage report leaves. The permission is still there after an update of LlmOnLan. |

The tests: 1 and 2, a unit test that looks for each button in the code, and the pictures' script, which presses **Show me** and compares the ring with the place it finds by itself. 3, the [questions](../spike/runs/show-and-tell/questions.json) and [their script](../spike/runs/show-and-tell/docs-ask.mjs). 4, the [bench of step 0](../spike/runs/computer-use/step0) and [the two ways of asking](../spike/runs/show-and-tell/ask.cjs).

## Not in it

Any press by the program · other windows than the settings · Blender, Unreal, Twinmotion (no names; they have tools of their own) · the same question asked from LOL Chat: the Docs first.

## Four questions

1. **The ring in our own app, steps 1 and 2: do we build it?** *I recommend yes, first. It downloads nothing and sends nothing.*
2. **In LOL Chat: the tutorial's picture only, or may cua read our own window?** *I recommend the picture only.*
3. **A question in the Docs goes to the farm's model, with sentence A?** *I recommend yes: it found the right tutorial 20 times of 20.*
4. **The system's settings with cua, with sentence B: Windows first, then your Mac?** *I recommend yes, after steps 1 to 3, and only if its trial passes the bar: today it shows too many wrong rings. On the Mac, one or two permissions is a choice for later, with your figures.*

**Without an answer, nothing is built.**

## Not checked

The ring itself, in the live app: the places are read in the code. The right step of a tutorial, chosen by the model. A ring drawn over Windows Settings: the trial found the places and drew them on pictures. The rings after the first. An English Windows. On a Mac: the ring, the pages after the first, CuaDriver with its own permission, and the better way of asking on your own list.

Counts and scripts: [show-and-tell](../spike/runs/show-and-tell). The first version of this plan, wider (any window, then presses), is in git at `e3769570`.
