# EXPORT_PROJECT_PLAN: take your app with you, and run it without LlmOnLan

**Status: approved by the owner, 2027-01-01** (17:16), first for an exhibition on one computer; the first work after client v0.2.39. Nothing is built yet. The owner (2026-12-29, 20:22): *"In the end we will need a way to export a standalone portable
project to reproduce outside the environment it is a factory of apps."* The last link of
[the Computer as a backend](COMPUTER_BACKEND_PLAN.md): it needs that plan's steps 2 and 3. The research is in
[LIVE_TEACH_EXPORT](../research/LIVE_TEACH_EXPORT_2026-12-29.md).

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

## Where is the AI, once outside?

The model isn't in the folder: Qwen4 weighs 35 GB. `settings.json` says where to ask:
- **[Ollama](https://ollama.com) on that computer (the default).** The README gives the one line to type.
- **A LlmOnLan farm**, at school.
- **Another service, with the person's own key.** Possible, because they all speak the same format. The README says that the data
  then leaves the computer. It is no longer LlmOnLan, so our *Local only* rule isn't touched, but I'd like your yes on it
  (question 2).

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

1. **Is this the right form:** a folder you double-click, with the AI from Ollama? Default: yes.
2. ~~**May an exported app be pointed at a paid service with the person's own key?**~~ **No** (the owner, 2027-01-01 21:41: *"I agree it stays out"*): LlmOnLan is local, and a
   visitor's photo would go to that service. The third choice above is not offered until an exhibition needs it, and the owner says so.
3. **Who is it for first?** An exhibition on one computer (my guess), a student's portfolio on the web, or a phone? It changes what
   comes after step 1. Default: the exhibition.
