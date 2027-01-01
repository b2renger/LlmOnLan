# EXPORT_PROJECT_PLAN: take your app with you, and run it without LlmOnLan

**Status: approved by the owner, 2027-01-01** (17:16), first for an exhibition on one computer. The owner (2026-12-29, 20:22): *"In the end we will need a way to export a standalone portable
project to reproduce outside the environment it is a factory of apps."* The last link of
[the Computer as a backend](COMPUTER_BACKEND_PLAN.md): it needs that plan's steps 2 and 3. The research is in
[LIVE_TEACH_EXPORT](../research/LIVE_TEACH_EXPORT_2026-12-29.md).

## Where it stands (2027-01-01)

**Step 1 is built, for client v0.2.40**: *Export as an app…* in the **⋯** of a project, tutorial 73 ([client.md](../context/client.md) has how it works).
**Step 0 is not done by its own words:** the folder has run with a stand-in for the model, then with a farm (Qwen4), in a browser that knows nothing of LlmOnLan, on this computer only. No Ollama,
no Mac, no computer without LlmOnLan yet: *Step 0, what is left* below is that run.

What step 0 by hand found:
- **One thing of the engine was missing**, and only the nightly test saw it: the style sheet of the closed frame, without which a *Render* box draws smaller. That frame must also be out of reach of the page's own rules, and of a page that writes its `<body>` again. The rest is found by itself: 139 modules by their imports, the sandbox's page and its libraries. Some 160 files, 4 MB.
- **The model's name.** A box may name a model of the farm, which no other computer has: the small server writes the one of `settings.json` over it.
- **"Do not think first"** is said differently to Ollama (`reasoning_effort`) and to a farm (`think`): the server asks which one it talks to.
- **The camera** needed a window of its own: in LlmOnLan it is the Computer's.
- **Some sentences named the farm, or a window that is not there**: five are said otherwise in an exported app.
- **Double-clicks**: cmd.exe wants Windows line ends in `start.cmd`; a Mac wants an executable `start.command`, a bit that a disk of Windows does not keep. The README has the line to type then.

### Step 0, what is left: Ollama and a small model, elsewhere (15 min, and the download)

On a computer without LlmOnLan, or with LlmOnLan closed.
1. Here: a graph *Caption my photo* (Image → Instruction → Preview, published), a page in front of it (tutorial 37), then *Export as an app…* with what it proposes (Ollama, `gemma4:e4b`), onto a USB stick.
2. There: Node.js (LTS) and Ollama, then `ollama pull gemma4:e4b` ([6.6 to 9.5 GB, text and pictures](https://ollama.com/library/gemma4), read 2027-01-01).
3. Double-click *start*. Expected: the browser opens the page, and the black window says its address and nothing else. On a Mac, from the stick and then from a folder: does it open, or refuse?
4. A photo. Expected: a caption. Write down the seconds of the first one (the model is loaded) and of the second.
5. Stop Ollama, ask again: one sentence on the page that says to start it. Start it, ask again: an answer, without closing anything.
6. Two things only a real Ollama can say: an Instruction whose answer is **a list** (the app asks for it with `response_format`; [Ollama's page](https://docs.ollama.com/capabilities/structured-outputs) says that it is read, not with which of its forms), and a **text of ten pages** (by default Ollama
   gives a model [4,096 tokens under 24 GB of graphics memory](https://docs.ollama.com/context-length): the end is probably cut, and the README says where to change it).
   Count the right answers of a *Filter* asked five times (a list of fruits and tools): a model that does not think first when a form is forced answers it almost at random. Seen on a farm with another model: 0 lists right in 5, where Qwen4 had 5 in 5.

### Step 1, its *Done when*

- **The nightly test is there** (`k69`): three graphs that hold each of the thirteen boxes of *At first* (*Filter* and *Condition* by their text rule, not by the model), inside and then outside, in a browser window and in an empty folder: the same texts, the same pictures, the same questions to the model.
- **The three pages of step 3** (a photo and its caption, a word to a pictogram, an idea to three questions) were in a test folder that is gone. Their graphs, written again by hand in an exported folder, were asked of Qwen4 on a farm: the caption in 1.5 s, the pictogram in 5.5 s, three questions in 1.6 to 1.9 s. *Filter* and *Condition* by the model were right too. Not compared with LlmOnLan: a model does not say the same thing twice. That the same questions are asked is `k69`'s.

## The chain, whole

```
 build a graph  ──►  publish it  ──►  a page in front  ──►  teach it your things  ──►  EXPORT
 (chat or hand)      (step 2)         (LOL Vibe, step 3)    (TEACH_A_MODEL)            a folder that runs alone
```

## What you would get

*Export as an app…* on a LOL Vibe project gives a folder (or a zip):

```
 my-photo-booth/
   start            double-click
   README.md        what it does, what it needs, in plain words
   settings.json    where the AI is: address, model, key (empty)
   page/            your page, as you made it
   graphs/          the graphs it uses
   models/          what you taught
   engine/          the part of the Computer that runs graphs
   server.mjs       a small web server, about a hundred lines
```

It is yours: LlmOnLan's code is under the MIT licence, so you can publish it, sell it, put it in an exhibition. The licences of the
libraries inside go with it, in a file: MIT for three.js and Matter, ISC for D3, and LGPL-2.1 for p5, which asks a little more
(its licence and a way to replace p5 by another version: a separate file, as it is now).

## How a page asks a graph today (the map, 2027-01-01)

1. LOL Vibe's Preview is a small server of the app, one a project, on 127.0.0.1 (`shell/src/main/studio.ts` ▸ `fileServer`): the project's files, and ours under `/lol-*`.
2. The page imports `/lol-computer.mjs` and calls `run('name', { inputs })`; it makes a picture small (1,536 px) and posts to `/lol-computer/run`.
3. `src/main/pageGraphs.ts` checks the Host, the Origin, the type and the size, then hands the request to the LOL Computer window.
4. There `computer/published.mjs` finds the published graph by its name, checks what was given, asks the person once, and runs a **copy** of it, a step at a time.
5. So the graph runs in the Computer's window, never in the page nor in main: `graph/runner.mjs` walks the boxes, and knows neither the app nor its screen.
6. The runner and every box are plain modules with no library: 138 files, 1.7 MB, found by following their imports. By hand besides: the sandbox's page and its libraries (three, p5, Matter, D3).
7. An *Instruction* box calls `app/ask.mjs`, which waits for a place (`core/governor.mjs`) and posts to `<farm>/v1/chat/completions` (`net/run.mjs`), streamed.
8. A *Code* or *Preview* box runs in a closed frame (`sandbox/host.mjs`), whose own policy lets nothing out.
9. What comes out of the boxes ticked as outputs goes back to the page: a text, or a picture as a data URL.
10. Outside, 2, 5, 6, 7 and 8 stay the same files. 1 and 3 become `server.mjs`; 4 loses its question (the person said yes by exporting); the farm's address becomes that server's own, which adds the key.

## Where is the AI, once outside?

The model isn't in the folder: Qwen4 weighs 35 GB. `settings.json` says where to ask:
- **[Ollama](https://ollama.com) on that computer (the default).** The README gives the one line to type.
- **A LlmOnLan farm**, at school.
- **Another service, with the person's own key**: not approved, and not there (question 2). An address in `https://` and a model of Ollama's own cloud are refused, by the export and by
  the app.

A small model answers less well than Qwen4. The export says it, and suggests trying the app with the smaller model **before**
leaving.

## What comes along, what doesn't

| | At first | Later | Not planned |
|---|---|---|---|
| **Boxes** | text, lists, conditions, *Instruction*, *Code*, pictures from the page | taught models; voice; reading a web address | Blender, PhotoCraft, ComfyQ (they need their own program) |
| **Secrets** | never: the export lists what to fill in | | |

**Before it writes anything, the export says what won't work outside**, box by box. A surprise at the exhibition is the
worst moment to learn it.

## How: two choices

**Where the graph runs**
- (a) **In the page, by the same code as in LlmOnLan (recommended).** The runner doesn't depend on our app: 19 files, plus the
  boxes, 1.4 MB. A graph gives the same result outside as inside, because it is the same program.
- (b) In the small server. Every box written a second time. No.

The small server has two jobs: give the page its files, and pass the questions to the AI, so that **a key never sits in the
page**, where any visitor could read it. It answers this computer only, unless a line of `settings.json` opens it.

**How it starts**
- (a) **With Node installed (recommended first)**: a light folder.
- (b) With Node inside the folder: nothing to install, some 80 MB more, one folder for Windows and one for Mac. Step 4.
- (c) A real program with its icon. Windows and Mac warn about a program they don't know, unless one pays for a signature. Not
  now.

## Steps

0. **One by hand (S).** I take the first page made in [step 3](COMPUTER_BACKEND_PLAN.md) and assemble its folder myself. *You see:* a
   photo captioned on a computer **without LlmOnLan**, with Ollama and a small model. *Done when:* it works there, and the
   list of what was missing is written. *From you:* any computer without LlmOnLan, or your yes to use a clean account on this
   one.
1. **The button (M).** *Export as an app…*, for the boxes of *At first*. *Done when:* the three pages of step 3 are exported and
   give the same answers outside as inside, and a nightly test does it again: export, start in an empty folder, compare.
2. **Taught models inside (S)**, after [TEACH_A_MODEL](TEACH_A_MODEL_PLAN.md) step 1.
3. **Voice (M)**, with a small engine that runs on the computer itself. To be studied.
4. **Nothing to install (S):** Node in the folder. *Done when:* someone who doesn't know what Node is starts it on a Windows computer
   and on a Mac.
5. **Back again (S).** The folder opens in LOL Vibe and the Computer, to be changed. So a class can pass projects around.

## Safety

- The export copies **what the page uses, from a list**, never the whole project folder: a forgotten file with a password stays
  home. It shows the list first.
- Someone else's exported app is a program: opened back in LlmOnLan (step 5), its graphs wait for a person's yes, as shared graphs
  do now.

## Questions

1. **Is this the right form:** a folder you double-click, with the AI from Ollama? Yes (2027-01-01).
2. **May an exported app be pointed at a paid service with the person's own key?** Not answered. It would take: `https://` allowed in `server.mjs` and in the export, a third line in *Where is the AI*,
   the README's warning that what people give the page then leaves the computer, and a sentence in [privacy.md](../context/privacy.md).
3. **Who is it for first?** An exhibition on one computer (my guess), a student's portfolio on the web, or a phone? It changes what
   comes after step 1. The exhibition (2027-01-01).
