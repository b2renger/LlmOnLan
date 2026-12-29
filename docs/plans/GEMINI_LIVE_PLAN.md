# GEMINI_LIVE_PLAN: a box in the Computer that talks to Google's live model, with the person's own key

**Status: set aside, 2026-12-29. Nothing is built.** The owner (20:22): *"ok but we need a local alternative"*, read as: option A,
nothing of Google's in LlmOnLan, and a local plan instead: **[LOCAL_LIVE_PLAN](LOCAL_LIVE_PLAN.md)**. What follows is kept for the
record, in case the owner wants option B one day. It breaks a rule we hold (*Local only*), so it waits for the owner's yes
**to the exact words below**, not only to the idea. The owner's ask (18:29): *"we should also be able to connect to gemini
live models with an api key (with a warning about privacy)"*. Part of [the overview](NEXT_CHAPTER_OVERVIEW.md). Size **M**.

## What it would do

A *Gemini Live* box: you talk, show the camera, and Google's model answers by voice at once, able to cut in and to call
tools. Our own *Converse* box already does a spoken conversation on the farm, with nothing leaving the school; it is
slower to answer and doesn't watch live video.

## What Google's terms say (read again on 2026-12-29; in force since 23 March 2026)

From [the Gemini API's additional terms](https://aistudio.google.com/docs/terms):

- **Age.** *"You must be 18 years of age or older to use the APIs."* And one may not use them in an application *"that is
  directed towards or is likely to be accessed by individuals under the age of 18."*
- **Europe: the paid service only.** *"You may use only Paid Services when making API Clients available to users in the
  European Economic Area, Switzerland, or the United Kingdom."*
- **What Google keeps, paid:** prompts and answers are logged *"for a limited period of time"*, to look for abuse. No
  number of days is given. In Europe the paid terms on data apply even to free use, so what is sent is not used to
  improve Google's products.

**What it means for us:** a key from the free tier is not allowed for an app we hand out in France, and the feature is for
adults. LlmOnLan is made for a school. Whether every student is 18 is something only you can answer.

**The law, as I understand it (not legal advice):** the European AI Act forbids systems that infer emotions in education, and
the CNIL says filming classrooms is excluded except in exceptional cases. So: no emotion reading, ever, and no camera
on a class.

**Price, from Google's page:** about $0.005 a minute in and $0.018 a minute out. A quarter of an hour of talk is about
35 cents.

## Options

- **A. Not in LlmOnLan.** Keep *Local only* whole, and improve *Converse* on the farm (answers sooner, a picture from the
  camera at each turn). Nothing leaves the school.
- **B. A hidden experiment (if you want one).** There is one installer for everybody, so **everyone's client would contain
  it**, asleep: it appears only on a computer where a line is added by hand to the settings file, and asks for a paid key.
  The other way is a separate test build that is never published: cleaner, and one more build to keep up.
- **C. For everyone, off by default.** I advise against it: the age rule, the paid key per person, and a school's data at
  Google.

**My recommendation: A. If you want to compare, B as a separate test build**, so that what we hand out to the school
keeps its promise whole.

## If B inside the client: the words that would change (your yes to each)

With a separate test build, only the warning on screen applies.

**CLAUDE.md**, *Local only*, today: *"inference, document reading, document search and speech never go to a cloud API."* It
would add:

> One exception, the owner's of <date>: the Computer's *Gemini Live* box, an experiment that is off by default, for an
> adult who enters their own paid Google key. Nothing else may use it.

**privacy.md**, one line:

> With *Experiments ▸ Gemini Live* on (off by default) and a person's own Google key, that box sends the microphone's
> sound, the camera's pictures (at most one a second, only while the box says *live*) and the words written in it **to
> Google, outside the school and outside this network**; Google logs them for a time it does not state. The key stays
> encrypted on this computer. The farm sees none of it.

**On screen, before the first start:** *"This box sends your voice and your camera to Google. They leave the school. Don't use
it with other people in the picture without asking them, and never with a class. You must be 18."* With *Cancel* chosen by
default, and a red *live, sending to Google* mark while it runs.

## Steps, if B

1. The setting, the key (encrypted by the system, `safeStorage`), the warning. *Done when:* off means no trace in the menu
   and no request, checked by a test.
2. The box: voice in and out, the camera by a person's press through the one door we have (`capture.mjs`). The connection is
   made by the main process, to Google's address only. *Done when:* a real conversation, and *Stop* closes the microphone
   and the connection within a second.
3. A page that compares it with *Converse*: time to the first word, cost, quality in French. *From you:* a paid key, and ten
   minutes of talk.

## Questions

1. **A, B or C?** Recommended: A; B only as a separate test build. Default: A, nothing is built.
2. **Are all the people who use LlmOnLan 18 or over?** It decides whether C could ever be possible.
