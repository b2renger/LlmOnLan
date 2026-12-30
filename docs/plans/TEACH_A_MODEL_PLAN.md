# TEACH_A_MODEL_PLAN: teach the Computer to recognise your things, and use what it learned

**Status: proposed, 2026-12-29. Nothing is built.** The owner (20:22): *"I want a way to teach, or autolabel with a condidence"*, and
*"we need to think of a way of teaching a model, and a way to run the taught models, I think this belongs in lol
computer"*. Part of [the overview](NEXT_CHAPTER_OVERVIEW.md); it goes with [the vision boxes](COMPUTER_SENSES_PLAN.md). The
research is in [LIVE_TEACH_EXPORT](../research/LIVE_TEACH_EXPORT_2026-12-29.md).

## The idea

You show examples and give them names. The Computer then says which name fits a new picture, **and how sure it is**.

```
 show it         ──►  name it      ──►  try it              ──►  use it
 20 pictures          "cup"             "cup, sure at 94 %"      a box in any graph,
 (camera, files)      "scissors"        "I don't know"           a page, an exported app
```

A student should reach *try it* in five minutes.

## Three levels of teaching

| | What it learns | Where | How long | Pictures needed |
|---|---|---|---|---|
| **1. By example** | *what is this?* a thing, a pose, a sound | **your laptop**, nothing is sent | seconds (to be measured) | about 10 a name (to be measured) |
| **2. On your objects** | *where are they?* a box around each | a big graphics card | an hour, perhaps | some hundreds, labelled |
| **3. A language model** | a way of writing, a narrow job | a big graphics card, a night | hours | hundreds of texts |

**Level 1 first (recommended).** The trick is not to train at all: a model that already sees well stays as it is, and your
examples are compared with the new picture. So it learns in seconds, a wrong example is removed with one click, and it runs on a
laptop. **Level 2** is where auto-labelling pays. **Level 3** mostly isn't needed: ten good examples written in an *Instruction*
box already do much of the job, and I'd try that first each time.

## The confidence, made honest

Most tools show *94 %* and it means little. Research says that models that see and speak are bad at knowing how sure they are.
So:

- **"I don't know" is an answer.** Below a line you can move, it doesn't guess.
- **The number is checked.** You label thirty new pictures yourself, and the box says: *"when it says it is sure, it is right 28 times
  out of 30"*. Without this check it writes *not checked* beside its numbers.

## Auto-labelling

You drop a folder of 300 pictures. The farm's Qwen4, or a model you taught, proposes a name for each. **The sure ones go
through; the others wait for you**, the least sure first, because those teach the most. You press a key a picture. What comes
out: the same pictures sorted by name, and a table. It is what level 2 needs to begin.

## Two new boxes

- ***Teach***: the examples, the names, the try-out, the check.
- ***Recognise***: a taught model, by its name. In: a picture (or a pose, a sound). Out: a name, how sure, and *I don't know*.

A taught model is **a small file in your data folder**: your examples and their names. You can give it to someone, or put it in
[an exported app](EXPORT_PROJECT_PLAN.md).

## Steps

0. **Measure (S, no graphics card).** Ten things, 1, 3, 5, 10 and 20 pictures each, on this computer and on a school laptop: DINOv2
   against SigLIP 2, against Qwen4 shown the same examples. *You see:* a table that no page gives. *Done when:* it says how
   many pictures are enough, and how often a sure answer is wrong. *From you:* nothing, or ten objects of the workshop that
   look alike.
1. **Teach and Recognise, for pictures (M).** *You see:* you teach your five objects with the webcam, and a lamp changes colour with
   the object shown. *Done when:* someone who has never seen it does that in five minutes.
2. **Auto-label a folder (M).** *Done when:* 300 pictures are sorted in less than a quarter of the time by hand, with the mistakes
   counted.
3. **Poses and sounds (M)**, once [the vision boxes](COMPUTER_SENSES_PLAN.md) give the points of a body. *Done when:* three poses and
   three sounds are taught and drive a page.
4. **Boxes around your own objects (M, an experiment).** The labelled folder teaches RF-DETR and
   [LibreYOLO26](../research/VISION_AUDIO_2026-12-29.md#added-2026-12-30-libreyolo26-the-owners-find) (added 2026-12-30: Apache, the same library
   teaches both) on the PRO 6000. *Done when:* a table: pictures,
   minutes, quality. Then we decide whether a farm should offer it: the pictures would travel to it, which needs your yes and a
   line in privacy.md.
5. **A language model, for one job (an experiment).** Superintelligence-1 taught to pick the right tool
   ([HELPER_MODELS](HELPER_MODELS_PLAN.md) has the test and its examples). *Done when:* we know if a tiny taught model beats
   Qwen4 on one narrow job.

## People

Taught with pictures of Paul, such a tool says *Paul*. The law treats recognising someone by their face as a special case, and a
school more so (not legal advice). You wrote *"not only faces objects, poses"* and *"a way to teach"*. That can include faces, and
I'm not sure it does, so I ask (question 2). In every case: no emotion reading, no filming of a class, and the pictures stay on the laptop.

## Privacy: the sentence to add (steps 1 and 2)

> *Teach* and *Recognise* work on this computer: the examples are kept in the data folder and are not sent. *Auto-label* with the
> farm's model sends each picture of the folder a person chose to the farm, which keeps nothing.

## Questions

1. **Steps 0 and 1 after the published graphs?** Recommended: yes.
2. **May people be taught by name?** Recommended: **not by us for now**: the box says it isn't made for it. The other choice: only
   for experiments, with adults who said yes for their own face. Default: the first.
