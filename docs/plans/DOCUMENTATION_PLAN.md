# DOCUMENTATION_PLAN: one guide, with an example and a picture for every feature

**Status: approved by the owner, 2026-12-30** (13:40, *"Yes to all your recomendation"*: inside the client and on the web, English first and French after, starting once v0.2.33 is out). **Changed by the owner the same evening (19:21): *"I want tutorials for every features in a docs tab in app that is detachable, it needs screen shots and concise and clear explanations. I will validate them one by one as working."* So a Docs tab in place of *Help* in the browser.** **Built the same evening for v0.2.34:** the tab **Docs** and its own window, 47 numbered tutorials (`shell/renderer/docs/tutorials.mjs`), one real picture each, taken by a script that walks each tutorial by real clicks in the real client (`shell/test/docs-pictures`). The owner validates them by their number. **Not built:** French texts (the sentences to type are in both languages), the web copy, the two other doors (*I teach with it*, *I run the farm*). The owner's ask (2026-12-30, 00:57): *"At some point we
also should have a full documentation with examples and tutorial for all the features we have"*. Size **M** for steps 1
and 2, then **S** a chapter.

## What exists today (counted 2026-12-30)

| | |
|---|---|
| Guides for people who use it | 5 files, 32,000 words (Getting started, the Computer, LOL Vibe, Home Assistant, the class sheets) |
| Pictures in the three long ones | **none** |
| Links to them from the client or the Farm app | **none**: a person inside LlmOnLan cannot reach them |
| Lessons inside the Computer | 15, each checked by a test |
| Examples inside the Computer | 47, one behind each box's **?** |
| Lessons inside LOL Vibe, Open WebUI's tools, the creative apps | none |

So the Computer is well taught, from inside. The rest is described, in long pages, in a place nobody is sent to. The section
*Using it* of Getting started packs a dozen features into paragraphs of up to twelve lines.

## What you would see

- **Help** in the top bar opens the guide, in the browser, from the computer itself: it works with no internet.
- **One page a feature**, all built the same way: what it is for (two lines), a picture, *Try it* (five steps at most, with the
  sentence to type), what to do when it fails, what leaves the computer.
- **A first page that sorts by what you want to do** (*make a poster, build a web page, read a sensor, ask a document*),
  not by the names of our tools.
- **Three doors:** I use it, I teach with it, I run the farm.
- Every picture is the real app, and taken again by a script at each release, so it does not go out of date.

## Options

**Where the guide lives**
- **A. Web pages shipped inside the client, and the same pages on GitHub Pages (recommended).** Written in Markdown in
  `docs/guide/`, turned into plain HTML by a small script. Works offline, in the version the person has; a teacher can
  send a link before the class. The web half publishes a site: it needs your yes.
- **B. Markdown on GitHub only.** Nothing to build. But it needs internet, and it shows the newest version, not theirs.
- **C. Everything as lessons inside the app.** (*Changed 2026-12-30, 13:56: the owner wants lessons in the app too; see [LEARN_AND_SUGGEST_PLAN](LEARN_AND_SUGGEST_PLAN.md), which shares this guide's files.*) The best way to learn a gesture, the worst place to look something up, and each
  lesson is code with its test.

**Pictures**
- **Taken by the client harness (recommended).** Ten of its scenarios already photograph the app. A guide page names its scenario,
  and the script writes the picture. A page whose scenario no longer runs fails the check: this is how the guide stays true.
- By hand. Quicker for the first page, wrong by the third release.

**Language**
- **English first, then French (recommended),** as the app itself is in English and the buttons are quoted by name. The *Try it*
  sentences are given in both from the start: the model answers in the language it is asked in.

## Steps

1. **The frame, and two pages.** `docs/guide/`, the script that makes the HTML, the pictures from the harness, **Help** in the top
   bar. The two pages: *Your first chat* and *A film made of code*. *You see:* the two pages, to judge the tone and the length
   before thirty more are written. *Done when:* both open from the packed client with the network cut, every button they
   name exists in the code (a test), and you said yes to the look.
2. **The pages people ask for first** (about ten): documents, pictures with ComfyQ, voice, a web page with LOL Vibe, *Annotate*, a
   project with the agent, the creative apps, the Computer in one page, publish a graph, your data and what leaves.
   *Done when:* a person who has never opened LlmOnLan follows three of them to the end, alone.
3. **The Computer.** Its 47 examples become the pages of its boxes, made from the same data as the **?** buttons: nothing is
   written twice. The long tutorial goes to the archive.
4. **The teacher's part:** the class sheets, five exercises of an hour in the school's own fields (graphic design, objects,
   space, web, motion), each tried on the farm's model, with what it gets wrong said.
5. **The operator's part:** from the 31,000 words of the farm's README, what an operator does in the panel. The rest stays there, for
   the people who build it.
6. **French**, page by page, once the English has stopped moving.

After each step the old text is **removed**, not kept beside the new one: two guides that disagree are worse than one short one.

## What it costs to keep

A change to a feature changes its page in the same commit, as the context modules already do. The test of step 1 catches a renamed
button; nothing catches a sentence that has become false but names no button. The review of every fifth session reads five pages.

## Questions

1. **Inside the client and on the web (A)?** Recommended: yes. The web half can wait.
2. **English first, French after?** Recommended: yes.
3. **When?** Recommended: step 1 after the next release, so that the pictures show the new Preferences and the creative apps.
